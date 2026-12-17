// Query keys and TanStack Query hooks for every route.
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, qs } from "./client";
import type {
  Activity,
  Contact,
  ContactDetail,
  ContactPage,
  Dashboard,
  Deal,
  DealDetail,
  DealRow,
  DeleteCheck,
  ListParams,
  Organization,
  OrganizationDetail,
  OrganizationRow,
  Page,
  Pipeline,
  Ref,
  Stage,
  Status,
} from "./types";
import { findCard, moveCard, placeCard } from "../lib/pipeline";

export type Kind = "organizations" | "contacts" | "deals";

export const keys = {
  dashboard: ["dashboard"] as const,
  pipeline: ["pipeline"] as const,
  today: ["today"] as const,
  list: (kind: Kind, params: object) => [kind, "list", params] as const,
  record: (kind: Kind, id: number) => [kind, "record", id] as const,
  options: (kind: Kind, params: object) => [kind, "options", params] as const,
  industries: ["organizations", "industries"] as const,
  deleteCheck: (kind: Kind, id: number) => [kind, "delete-check", id] as const,
};

// ---- Lists ----

export function useOrganizations(params: ListParams) {
  return useQuery({
    queryKey: keys.list("organizations", params),
    queryFn: () => api.get<Page<OrganizationRow>>(`/organizations${qs(params)}`),
    placeholderData: keepPreviousData,
  });
}

export function useContacts(params: ListParams & { status?: Status }) {
  return useQuery({
    queryKey: keys.list("contacts", params),
    queryFn: () => api.get<ContactPage>(`/contacts${qs(params)}`),
    placeholderData: keepPreviousData,
  });
}

export function useDeals(params: ListParams) {
  return useQuery({
    queryKey: keys.list("deals", params),
    queryFn: () => api.get<Page<DealRow>>(`/deals${qs(params)}`),
    placeholderData: keepPreviousData,
  });
}

// ---- Records ----

export function useOrganization(id: number) {
  return useQuery({
    queryKey: keys.record("organizations", id),
    queryFn: () => api.get<OrganizationDetail>(`/organizations/${id}`),
  });
}

export function useContact(id: number) {
  return useQuery({
    queryKey: keys.record("contacts", id),
    queryFn: () => api.get<ContactDetail>(`/contacts/${id}`),
  });
}

export function useDeal(id: number) {
  return useQuery({
    queryKey: keys.record("deals", id),
    queryFn: () => api.get<DealDetail>(`/deals/${id}`),
  });
}

// ---- Pickers ----

export function fetchOrganizationOptions(q: string) {
  return api.get<Ref[]>(`/organizations/options${qs({ q })}`);
}

export function fetchContactOptions(organizationId: number, q: string) {
  return api.get<Ref[]>(`/contacts/options${qs({ organization_id: organizationId, q })}`);
}

export function useIndustries() {
  return useQuery({
    queryKey: keys.industries,
    queryFn: () => api.get<string[]>("/organizations/industries"),
    staleTime: 60_000,
  });
}

export function useDeleteCheck(kind: Kind, id: number | null) {
  return useQuery({
    queryKey: keys.deleteCheck(kind, id ?? 0),
    queryFn: () => api.get<DeleteCheck>(`/${kind}/${id}/delete-check`),
    enabled: id !== null,
    staleTime: 0,
    gcTime: 0,
  });
}

// ---- Today ----

/** The server's today ("2026-12-17"), so the browser never uses its own clock for dates.
 * Undefined until it arrives, or when `enabled` is false. */
export function useToday(enabled = true): string | undefined {
  const query = useQuery({
    queryKey: keys.today,
    queryFn: () => api.get<{ today: string }>("/today"),
    enabled,
  });
  return query.data?.today;
}

// ---- Dashboard and pipeline ----

export function useDashboard() {
  return useQuery({ queryKey: keys.dashboard, queryFn: () => api.get<Dashboard>("/dashboard") });
}

export function usePipeline(enabled = true) {
  return useQuery({
    queryKey: keys.pipeline,
    queryFn: () => api.get<Pipeline>("/pipeline"),
    enabled,
  });
}

// ---- Changes. Each one refreshes every query when it succeeds (App.tsx). ----

export type OrganizationInput = {
  name: string;
  website: string | null;
  industry: string | null;
  notes: string | null;
};
export type ContactInput = {
  name: string;
  organization_id: number | null;
  email: string | null;
  phone: string | null;
  job_title: string | null;
  status: Status;
};
export type DealInput = {
  name: string;
  organization_id: number | null;
  contact_id: number | null;
  stage: Stage;
  value: number | null;
  probability: number | null;
  close_date: string | null;
};
export type ActivityInput = {
  type: "note" | "call" | "email";
  description: string;
  occurred_at: string;
  follow_up_date: string | null;
  contact_id?: number;
  deal_id?: number;
};

export function useSaveOrganization() {
  return useMutation({
    mutationFn: ({ id, body }: { id?: number; body: OrganizationInput }) =>
      id
        ? api.patch<Organization>(`/organizations/${id}`, body)
        : api.post<Organization>("/organizations", body),
  });
}

export function useSaveContact() {
  return useMutation({
    mutationFn: ({ id, body }: { id?: number; body: ContactInput }) =>
      id ? api.patch<Contact>(`/contacts/${id}`, body) : api.post<Contact>("/contacts", body),
  });
}

export function useSaveDeal() {
  return useMutation({
    mutationFn: ({ id, body }: { id?: number; body: Partial<DealInput> }) =>
      id ? api.patch<Deal>(`/deals/${id}`, body) : api.post<Deal>("/deals", body),
  });
}

export function useDelete(kind: Kind | "activities") {
  return useMutation({
    mutationKey: ["delete", kind],
    mutationFn: (id: number) => api.delete(`/${kind}/${id}`),
  });
}

export function useSaveActivity() {
  return useMutation({
    mutationFn: ({ id, body }: { id?: number; body: Partial<ActivityInput> & { done?: boolean } }) =>
      id ? api.patch<Activity>(`/activities/${id}`, body) : api.post<Activity>("/activities", body),
  });
}

// ---- Pipeline moves (spec 6.8, plan "The pipeline moves cards in its cached copy first") ----

export type MoveInput = { id: number; stage: Stage; index: number };

// Moves still waiting for the server, and whether any of them overlapped. Shared by every board.
let movesWaiting = 0;
let movesOverlapped = false;

/**
 * Moves the card in the cached pipeline at once, then tells the server. The server's reply
 * replaces the copy, unless another move started meanwhile: then the pipeline is fetched again
 * once the last move is answered, so a card never jumps back. A refused move puts just that card
 * back and calls onRefused with the server's message.
 */
export function useMoveDeal(onRefused: (message: string) => void) {
  const client = useQueryClient();
  return useMutation({
    mutationKey: ["move"],
    meta: { skipRefresh: true },
    mutationFn: ({ id, stage, index }: MoveInput) =>
      api.post<Pipeline>(`/deals/${id}/move`, { stage, index }),
    onMutate: async ({ id, stage, index }) => {
      if (movesWaiting > 0) movesOverlapped = true;
      movesWaiting += 1;
      await client.cancelQueries({ queryKey: keys.pipeline });
      const before = client.getQueryData<Pipeline>(keys.pipeline);
      if (!before) return { found: null };
      const found = findCard(before.stages, id);
      client.setQueryData<Pipeline>(keys.pipeline, {
        ...before,
        stages: moveCard(before.stages, id, stage, index, before.today),
      });
      return { found };
    },
    onSuccess: (reply) => {
      if (movesWaiting === 1 && !movesOverlapped) client.setQueryData(keys.pipeline, reply);
    },
    onError: (error, _vars, context) => {
      const now = client.getQueryData<Pipeline>(keys.pipeline);
      const found = context?.found;
      if (now && found) {
        client.setQueryData<Pipeline>(keys.pipeline, {
          ...now,
          stages: placeCard(now.stages, found.card, found.stage, found.index),
        });
      }
      onRefused(error.message);
    },
    onSettled: () => {
      movesWaiting -= 1;
      if (movesWaiting > 0) return;
      if (movesOverlapped) void client.invalidateQueries({ queryKey: keys.pipeline });
      movesOverlapped = false;
      // Everything else (the dashboard, lists, timelines) catches up as after any change.
      void client.invalidateQueries({
        predicate: ({ queryKey }) => queryKey[0] !== "pipeline" && queryKey[1] !== "delete-check",
      });
    },
  });
}
