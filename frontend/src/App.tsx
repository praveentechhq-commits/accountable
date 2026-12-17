import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createBrowserRouter, RouterProvider } from "react-router";
import { ServerDownError, setServerDown } from "./api/client";
import { AppShell } from "./components/AppShell";
import { ContactPage } from "./pages/Contact";
import { ContactsPage } from "./pages/Contacts";
import { DashboardPage } from "./pages/Dashboard";
import { DealPage } from "./pages/Deal";
import { DealsPage } from "./pages/Deals";
import { NotFoundPage } from "./pages/NotFound";
import { OrganizationPage } from "./pages/Organization";
import { OrganizationsPage } from "./pages/Organizations";
import { PipelinePage } from "./pages/Pipeline";

function onError(error: unknown) {
  if (error instanceof ServerDownError) setServerDown(true);
}

export function makeQueryClient(): QueryClient {
  const client: QueryClient = new QueryClient({
    queryCache: new QueryCache({ onError }),
    mutationCache: new MutationCache({
      onError,
      // Any change refreshes everything, so the dashboard can't fall behind (6.4).
      // The pipeline's moves are the exception: they refresh it themselves.
      onSuccess: (_data, variables, _ctx, mutation) => {
        if (mutation.meta?.skipRefresh) return;
        // A deleted record isn't asked for again: its page is about to go away.
        const [action, kind] = mutation.options.mutationKey ?? [];
        void client.invalidateQueries({
          predicate: ({ queryKey }) =>
            queryKey[1] !== "delete-check" &&
            !(action === "delete" && queryKey[0] === kind && queryKey[2] === variables),
        });
      },
    }),
    defaultOptions: {
      queries: {
        staleTime: 10_000,
        // Retry while the backend starts, so the server-down message doesn't flash.
        retry: (count, error) => error instanceof ServerDownError && count < 3,
        retryDelay: (attempt) => Math.min(500 * 2 ** attempt, 3000),
      },
    },
  });
  return client;
}

const router = createBrowserRouter([
  {
    element: <AppShell />,
    children: [
      { path: "/", element: <DashboardPage /> },
      { path: "/organizations", element: <OrganizationsPage /> },
      { path: "/organizations/:id", element: <OrganizationPage /> },
      { path: "/contacts", element: <ContactsPage /> },
      { path: "/contacts/:id", element: <ContactPage /> },
      { path: "/deals", element: <DealsPage /> },
      { path: "/deals/:id", element: <DealPage /> },
      { path: "/pipeline", element: <PipelinePage /> },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
]);

const queryClient = makeQueryClient();

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  );
}
