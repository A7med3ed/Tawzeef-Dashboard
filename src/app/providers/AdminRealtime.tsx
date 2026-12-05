import { watchQueryInterests } from "@/shared/realtime/runtime/interests";
import { createInvalidationScheduler } from "@/shared/realtime/runtime/invalidation";
import { useEffect, useState, type PropsWithChildren } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { AdminUser } from "@/modules/auth/services/authApi";
import { announcementQueryKeys } from "@/modules/announcements/services/queryKeys";
import { supportQueryKeys } from "@/modules/support/services/queryKeys";
import { organizationsQueryKeys } from "@/modules/organizations/services/queryKeys";
import { createAdminRealtimeClient } from "@/shared/realtime/adminRealtime";

import {
  AdminRealtimeContext,
  AdminRealtimeDomainsContext,
  type RealtimeState,
} from "@/shared/realtime/adminRealtimeContext";
type NotificationSignal = {
  action: string;
  event_id: string;
  notification_type: string;
  resource_id: string | null;
  resource_type: string | null;
};

function isNotificationSignal(value: unknown): value is NotificationSignal {
  if (value === null || typeof value !== "object") return false;
  const signal = value as Record<string, unknown>;
  return (
    typeof signal.event_id === "string" &&
    typeof signal.action === "string" &&
    typeof signal.notification_type === "string" &&
    (signal.resource_type === null ||
      typeof signal.resource_type === "string") &&
    (signal.resource_id === null || typeof signal.resource_id === "string")
  );
}

export function AdminRealtime({
  user,
  children,
}: PropsWithChildren<{ user: AdminUser | null }>) {
  const queryClient = useQueryClient();
  const [domains, setDomains] = useState<Record<string, RealtimeState>>({});
  const [state, setState] = useState<RealtimeState>("unavailable");
  const userId = user?.id;
  const canManageAds =
    user?.effective_permissions.includes("ads.manage") ?? false;
  const canManageAnnouncements =
    user?.effective_permissions.includes("notifications.broadcast") ?? false;
  const canManageSupport =
    user?.effective_permissions.includes("support.view") ?? false;
  const canViewBilling =
    user?.effective_permissions.includes("billing.view") ?? false;
  const canExportReports =
    user?.effective_permissions.includes("reports.export") ?? false;

  useEffect(() => {
    if (!userId) return;

    const stopInterests = watchQueryInterests(queryClient);
    const scheduler = createInvalidationScheduler(queryClient);
    const invalidate = (queryKey: readonly unknown[]) => scheduler.enqueue(queryKey);
    const authorizationController = new AbortController();
    const echo = createAdminRealtimeClient(authorizationController.signal, `${userId}:${[canManageAds, canManageAnnouncements, canManageSupport, canViewBilling, canExportReports].join(",")}`);
    if (!echo) return () => { scheduler.dispose(); stopInterests(); authorizationController.abort(); };
    const invalidateSupport = (resourceId?: string | null) => {
      invalidate(supportQueryKeys.inboxRoot());
      invalidate(supportQueryKeys.report());
      if (resourceId) {
        invalidate(supportQueryKeys.case(resourceId));
        for (const section of ["messages", "events", "attachments"] as const) {
          invalidate(supportQueryKeys.historySection(resourceId, section));
        }
      } else {
        invalidate(supportQueryKeys.caseRoot());
        invalidate(supportQueryKeys.historyRoot());
      }
    };
    let connected = false;
    const healthyDomains = new Set<string>();
    const subscribed = new Set<string>();
    const updateState = () => {
      setDomains(Object.fromEntries(["notifications", "ads", "announcements", "support", "billing", "reports"].map(name => [name, connected && subscribed.has(name) ? "connected" : "unavailable"])));
      const nextReady = connected && subscribed.has("notifications");
      setState(nextReady ? "connected" : "connecting");
      for (const name of subscribed) if (connected && !healthyDomains.has(name)) { healthyDomains.add(name); reconcileDomain(name); }
      for (const name of healthyDomains) if (!connected || !subscribed.has(name)) healthyDomains.delete(name);
    };
    const notifications = echo.private(`users.${userId}.notifications`);
    const onNotification = (value: unknown) => {
      if (
        !isNotificationSignal(value) ||
        value.notification_type !== "support_case_activity" ||
        value.resource_type !== "support_case"
      )
        return;
      invalidateSupport(value.resource_id);
    };
    notifications.listen(".notifications.changed", onNotification);
    notifications.error(() => { subscribed.delete("notifications"); updateState(); });
    notifications.subscribed(() => {
      subscribed.add("notifications");
      updateState();
    });

    const ads = canManageAds ? echo.private("admin.ads") : null;
    const onAdChanged = () => {
      invalidate(["sponsored-ads"]);
    };
    ads?.listen(".ads.placement-changed", onAdChanged);
    ads?.error(() => { subscribed.delete("ads"); updateState(); });
    ads?.subscribed(() => {
      subscribed.add("ads");
      updateState();
    });

    const announcements = canManageAnnouncements
      ? echo.private("admin.announcements")
      : null;
    const onAnnouncementChanged = (value: unknown) => {
      if (value === null || typeof value !== "object") return;
      const announcementId = (value as Record<string, unknown>).announcement_id;
      if (typeof announcementId !== "string") return;
      invalidate(announcementQueryKeys.historyRoot());
      invalidate(announcementQueryKeys.preparation(announcementId));
    };
    announcements?.listen(".announcements.changed", onAnnouncementChanged);
    announcements?.error(() => { subscribed.delete("announcements"); updateState(); });
    announcements?.subscribed(() => {
      subscribed.add("announcements");
      updateState();
    });

    const support = canManageSupport ? echo.private("admin.support") : null;
    const onSupportCaseChanged = (value: unknown) => {
      if (value === null || typeof value !== "object") return;
      const payload = value as Record<string, unknown>;
      const caseId = payload.case_id;
      if (typeof caseId === "string") invalidateSupport(caseId);
      if (typeof payload.organization_id === "number") {
        invalidate(organizationsQueryKeys.support(String(payload.organization_id)));
      }
    };
    support?.listen(".support.case-changed", onSupportCaseChanged);
    support?.error(() => { subscribed.delete("support"); updateState(); });
    support?.subscribed(() => {
      subscribed.add("support");
      updateState();
    });

    const billing = canViewBilling ? echo.private("admin.billing") : null;
    const onBillingChanged = () => {
      invalidate(["admin-billing"]);
      invalidate(["admin-billing-detail"]);
      invalidate(organizationsQueryKeys.supportRoot());
    };
    billing?.listen(".billing.changed", onBillingChanged);
    billing?.error(() => { subscribed.delete("billing"); updateState(); });
    billing?.subscribed(() => {
      subscribed.add("billing");
      updateState();
    });

    const reports = canExportReports
      ? echo.private(`admins.${userId}.reports`)
      : null;
    const onReportExportChanged = (value: unknown) => {
      if (value === null || typeof value !== "object") return;
      if (typeof (value as Record<string, unknown>).export_id !== "string")
        return;
      invalidate(["admin-report-exports"]);
    };
    reports?.listen(".reports.export-changed", onReportExportChanged);
    reports?.error(() => { subscribed.delete("reports"); updateState(); });
    reports?.subscribed(() => {
      subscribed.add("reports");
      updateState();
    });

    const reconcileDomain = (name: string) => {
      if (name === "support" || (name === "notifications" && canManageSupport)) invalidateSupport();
      if (name === "billing") { invalidate(["admin-billing"]); invalidate(["admin-billing-detail"]); invalidate(organizationsQueryKeys.supportRoot()); }
      if (name === "reports") invalidate(["admin-report-exports"]);
      if (name === "ads") invalidate(["sponsored-ads"]);
      if (name === "announcements") { invalidate(announcementQueryKeys.historyRoot()); invalidate(["announcement-preparation"]); }
    };
    const reconcile = () => { healthyDomains.forEach(reconcileDomain); };

    const stopConnectionListener = echo.connector.onConnectionChange(
      (status) => {
        connected = status === "connected";
        if (!connected) subscribed.clear();
        updateState();

      },
    );

    window.addEventListener("landaskab:realtime-reconcile", reconcile);
    return () => {
      scheduler.dispose();
      stopInterests();
      window.removeEventListener("landaskab:realtime-reconcile", reconcile);
      authorizationController.abort();
      stopConnectionListener();
      notifications.stopListening(".notifications.changed", onNotification);
      ads?.stopListening(".ads.placement-changed", onAdChanged);
      announcements?.stopListening(
        ".announcements.changed",
        onAnnouncementChanged,
      );
      support?.stopListening(".support.case-changed", onSupportCaseChanged);
      billing?.stopListening(".billing.changed", onBillingChanged);
      reports?.stopListening(".reports.export-changed", onReportExportChanged);
      echo.disconnect();
    };
  }, [
    canManageAds,
    canManageAnnouncements,
    canManageSupport,
    canViewBilling,
    canExportReports,
    queryClient,
    userId,
  ]);

  return (
    <AdminRealtimeContext.Provider value={state}>
      <AdminRealtimeDomainsContext.Provider value={domains}>{children}</AdminRealtimeDomainsContext.Provider>
    </AdminRealtimeContext.Provider>
  );
}
