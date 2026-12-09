import { useAdminSession } from "@/modules/auth/context/sessionContext";
import { organizationsApi } from "@/modules/organizations/services/organizationsApi";
import { ApiError } from "@/shared/services/client";
import { type ConfirmDialogState } from "@/shared/components/feedback/ConfirmDialog";
import { useAdminRealtime } from "@/shared/realtime/adminRealtimeContext";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { invalidateOrganizationMutation } from "../services/queryInvalidation";
import { organizationsQueryKeys } from "../services/queryKeys";import { tr } from "@/i18n";
import { useT } from "@/i18n/react";


type PendingAction = {
  dialog: ConfirmDialogState;
  run: (reason: string) => Promise<unknown>;
  remove?: boolean;
} | null;

/** Owns this screen's requests, form state and mutation lifecycle. */
export default function useOrganizationDetailPage() {
  useT();
  const { organizationId = "" } = useParams();
  const realtime = useAdminRealtime("billing");
  const [params, setParams] = useSearchParams();
  const { can } = useAdminSession();
  const client = useQueryClient();
  const navigate = useNavigate();
  const [overviewContextRequested, setOverviewContextRequested] =
    useState(false);
  const requestedTab = params.get("tab") ?? "overview";
  const contextTabs = ["billing"];
  const supportNeeded =
    contextTabs.includes(requestedTab) || overviewContextRequested;
  const detail = useQuery({
    queryKey: organizationsQueryKeys.detail(organizationId),
    queryFn: ({ signal }) => organizationsApi.detail(organizationId, signal),
    enabled: Boolean(organizationId),
  });
  const support = useQuery({
    queryKey: organizationsQueryKeys.support(organizationId),
    queryFn: ({ signal }) => organizationsApi.support(organizationId, signal),
    enabled: Boolean(organizationId) && supportNeeded,
    staleTime: 5 * 60_000,
    refetchInterval: realtime === "connected" ? false : 5 * 60_000,
    refetchIntervalInBackground: false,
  });
  const [pending, setPending] = useState<PendingAction>(null);
  const [reason, setReason] = useState("");
  const [feedback, setFeedback] = useState("");
  const mutation = useMutation({
    mutationFn: ({
      run,
      reason: nextReason,
    }: {
      run: (reason: string) => Promise<unknown>;
      reason: string;
    }) => run(nextReason),
    onSuccess: async () => {
      const removed = pending?.remove;
      setPending(null);
      setReason("");
      if (removed) {
        navigate("/admin/organizations", { replace: true });
        return;
      }
      setFeedback(tr("organizations:useOrganizationDetailPage.organizationUpdatedAndTheActionWas"));
      await invalidateOrganizationMutation(client, organizationId);
    },
    onError: (error) =>
      setFeedback(
        error instanceof ApiError
          ? error.message
          : tr("organizations:useOrganizationDetailPage.theActionCouldNotBeCompleted"),
      ),
  });
  const ask = (
    dialog: ConfirmDialogState,
    run: (nextReason: string) => Promise<unknown>,
    remove = false,
  ) => {
    setFeedback("");
    setReason("");
    setPending({ dialog, run, remove });
  };
  const actions = {
    verify: () => organizationsApi.verify(organizationId),
    reject: (reason: string) => organizationsApi.reject(organizationId, reason),
    trust: (trusted: boolean) =>
      organizationsApi.trust(organizationId, trusted),
    suspend: (reason: string) =>
      organizationsApi.suspend(organizationId, reason),
    archive: (reason: string) =>
      organizationsApi.archive(organizationId, reason),
    restore: () => organizationsApi.restore(organizationId),
    remove: () => organizationsApi.remove(organizationId),
  };
  return {
    actions,
    detail,
    supportNeeded,
    support,
    can,
    requestedTab,
    params,
    setParams,
    setOverviewContextRequested,
    feedback,
    ask,
    organizationId,
    pending,
    reason,
    setReason,
    mutation,
    setPending,
  };
}
