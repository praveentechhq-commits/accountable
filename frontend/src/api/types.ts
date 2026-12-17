// Reply shapes, matching backend/accountable/schemas.py.
import type { Blocker } from "./client";

export type Stage = "new" | "qualified" | "proposal" | "negotiation" | "won" | "lost";
export type Status = "lead" | "qualified" | "customer";
export type ManualType = "note" | "call" | "email";
export type ActivityType = ManualType | "stage_change" | "status_change";
export type RecordKind = "organization" | "contact" | "deal";

export type Ref = { id: number; name: string };
export type RecordRef = Ref & { kind: RecordKind };

export type Page<T> = { items: T[]; total: number; page: number; page_size: number };

export type Organization = {
  id: number;
  name: string;
  website: string | null;
  industry: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
};
export type OrganizationRow = {
  id: number;
  name: string;
  website: string | null;
  industry: string | null;
  contact_count: number;
  open_value: number;
};
export type DealSummary = {
  id: number;
  name: string;
  stage: Stage;
  value: number;
  close_date: string | null;
  is_late: boolean;
};
export type OrganizationDetail = Organization & {
  contacts: { id: number; name: string; job_title: string | null; status: Status }[];
  deals: DealSummary[];
};

export type Contact = {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  job_title: string | null;
  organization_id: number;
  status: Status;
  created_at: string;
  updated_at: string;
};
export type ContactRow = {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  job_title: string | null;
  status: Status;
  organization: Ref;
};
export type StatusCounts = Record<Status | "all", number>;
export type ContactPage = Page<ContactRow> & { counts: StatusCounts };

export type TimelineEntry = {
  id: number;
  type: ActivityType;
  description: string;
  occurred_at: string;
  follow_up_date: string | null;
  done: boolean;
  automatic: boolean;
  /** Sent by the server (plan section 1, timeline.py) and kept here to match the reply. The
   * screens don't read it: DueBadge works overdue out from the server's today instead. */
  overdue: boolean;
  contact: Ref | null;
  deal: Ref | null;
};
export type ContactDetail = Contact & {
  organization: Ref;
  deals: DealSummary[];
  timeline: TimelineEntry[];
};

export type Deal = {
  id: number;
  name: string;
  organization_id: number;
  contact_id: number;
  stage: Stage;
  value: number;
  probability: number;
  close_date: string | null;
  position: number;
  is_late: boolean;
  created_at: string;
  updated_at: string;
};
export type DealRow = {
  id: number;
  name: string;
  stage: Stage;
  value: number;
  probability: number;
  close_date: string | null;
  is_late: boolean;
  organization: Ref;
  contact: Ref;
};
export type DealDetail = Deal & {
  organization: Ref;
  contact: Ref;
  expected_revenue: number;
  timeline: TimelineEntry[];
};

export type DeleteCheck = { can_delete: boolean; blockers: Blocker[]; activity_count: number };

export type Card = {
  id: number;
  name: string;
  stage: Stage;
  value: number;
  probability: number;
  close_date: string | null;
  position: number;
  is_late: boolean;
  organization: Ref;
  contact: Ref;
};
export type Pipeline = { today: string; stages: { stage: Stage; deals: Card[] }[] };

export type Activity = {
  id: number;
  type: ActivityType;
  contact_id: number | null;
  deal_id: number | null;
  description: string;
  occurred_at: string;
  follow_up_date: string | null;
  done: boolean;
  automatic: boolean;
};

export type Dashboard = {
  today: string;
  tiles: {
    open_value: number;
    open_count: number;
    expected_revenue: number;
    won_month_value: number;
    won_month_count: number;
    overdue_count: number;
    due_soon_count: number;
  };
  months: { month: string; value: number; count: number }[];
  funnel: { stage: Stage; value: number; count: number }[];
  follow_ups: {
    id: number;
    description: string;
    follow_up_date: string;
    /** Matches the reply; the screens use the dashboard's `today` instead (see TimelineEntry). */
    overdue: boolean;
    record: RecordRef;
  }[];
  recent: {
    id: number;
    type: ActivityType;
    description: string;
    occurred_at: string;
    automatic: boolean;
    record: RecordRef;
  }[];
};

export type ListParams = { q?: string; sort?: string; order?: "asc" | "desc"; page?: number };
