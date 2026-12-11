import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { PlanEditorCard } from "@/modules/billing/components/plans/PlanEditorCard";
import { billingApi } from "@/modules/billing/services/billingApi";
import { ErrorState, LoadingState } from "@/shared/components/feedback/AsyncState";
import { AdminPageHeader } from "@/shared/components/layout/AdminPageHeader";
import { adminPaths } from "@/shared/utils/navigation/adminPaths";
import { tr } from "@/i18n";
import { useT } from "@/i18n/react";

export function AdminPlansPage() {
  useT();
  const query = useQuery({
    queryKey: ["admin-billing-plans"],
    queryFn: ({ signal }) => billingApi.plans(signal),
  });
  return (
    <>
      <AdminPageHeader
        eyebrow={tr("billing:adminPlansPage.financialOperations")}
        title={tr("billing:adminPlansPage.plans")}
        description={tr("billing:adminPlansPage.controlPlanPricesDetailsLimitsFeatures")}
        actions={<Link className="button button--secondary" to={adminPaths.billing}>{tr("billing:adminPlansPage.backToBilling")}</Link>}
      />
      <p className="mb-5 rounded-xl border border-line bg-surface px-4 py-3 text-xs leading-5 text-ink-muted" role="note">{tr("billing:adminPlansPage.priceChangesApplyToNewCheckouts")}</p>
      {query.isPending ? <LoadingState layout="cards" label={tr("billing:adminPlansPage.loadingPlans")} /> : null}
      {query.isError ? <ErrorState message={query.error.message} onRetry={() => void query.refetch()} /> : null}
      {query.data ? (
        <div className="grid gap-6">
          {query.data.map((plan) => <PlanEditorCard key={plan.id} plan={plan} />)}
        </div>
      ) : null}
    </>
  );
}
