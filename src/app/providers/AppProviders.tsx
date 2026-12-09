import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { PropsWithChildren } from "react";
import { useState } from "react";
import { Provider } from "react-redux";
import { PersistGate } from "redux-persist/integration/react";
import { persistor, store } from "@/app/store/index";
import { AdminSessionProvider } from "@/modules/auth/context/AdminSessionProvider";
import { useAdminSession } from "@/modules/auth/context/sessionContext";
import { AdminRealtime } from "./AdminRealtime";
import { LocaleRefetch } from "./LocaleRefetch";
import { ApiError } from "@/shared/services/client";
import { AppLoadingState } from "@/shared/components/feedback/AppLoadingState";import { tr } from "@/i18n";
import { useT } from "@/i18n/react";


function SessionRealtime({ children }: PropsWithChildren) {
  const { user } = useAdminSession();
  return <AdminRealtime user={user}>{children}</AdminRealtime>;
}

export function AppProviders({ children }: PropsWithChildren) {
  useT();
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            retry: (failureCount, error) => {
              if (error instanceof ApiError && (error.status === 429 || (error.status === 503 && error.retryAfterMs !== undefined) || (error.status > 0 && error.status < 500))) return false;
              return failureCount < 1;
            },
            retryDelay: (attempt, error) => error instanceof ApiError && error.retryAfterMs !== undefined
              ? error.retryAfterMs
              : Math.min(1_000 * 2 ** attempt, 30_000),
            refetchOnWindowFocus: false,
          },
          mutations: {
            retry: false,
          },
        },
      }),
  );

  return (
    <Provider store={store}>
      <PersistGate loading={<AppLoadingState label={tr("ui:appProviders.restoringYourAdminWorkspace")} />} persistor={persistor}>
        <QueryClientProvider client={queryClient}>
          <LocaleRefetch />
          <AdminSessionProvider><SessionRealtime>{children}</SessionRealtime></AdminSessionProvider>
        </QueryClientProvider>
      </PersistGate>
    </Provider>
  );
}
