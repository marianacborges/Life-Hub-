import { QueryClient } from "@tanstack/react-query";

// A single client shared by the router and by imperative helpers (sign-out
// teardown). Created once per tab so the cache survives route changes.
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
      refetchOnWindowFocus: false,
      // Os dados ficam no próprio aparelho: as telas atualizam mesmo sem internet.
      networkMode: "always",
    },
    mutations: { networkMode: "always" },
  },
});
