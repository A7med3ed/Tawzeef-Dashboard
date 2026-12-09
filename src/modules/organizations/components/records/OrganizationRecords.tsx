import {
  organizationsApi,
  type OrganizationRelatedResource,
} from "@/modules/organizations/services/organizationsApi";
import { organizationsQueryKeys } from "@/modules/organizations/services/queryKeys";
import type { AdminRelatedRecord } from "@/shared/services/generated/types.gen";
import {
  AdminDataTable,
  type AdminDataColumn,
} from "@/shared/components/data/AdminDataTable";
import {
  ErrorState,
  SectionLoadingState,
} from "@/shared/components/feedback/AsyncState";
import { DetailLink } from "@/shared/components/navigation/RecordLink";
import { StatusPill } from "@/shared/components/records/StatusPill";
import {formatDate} from "@/shared/utils/dates/formatDate";
import {formatMoney} from "@/shared/utils/money/formatMoney";
import {humanize} from "@/shared/utils/text/humanize";
import { useDebouncedValue } from "@/shared/hooks/timing/useDebouncedValue";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  BriefcaseBusiness,
  ClipboardList,
  CreditCard,
  Mail,
  ReceiptText,
  UsersRound,
} from "lucide-react";
import { useState } from "react";import { tr } from "@/i18n";
import { useT } from "@/i18n/react";


const value = (record: AdminRelatedRecord, key: string) => record[key];

const text = (record: AdminRelatedRecord, key: string, fallback = "—") => {
  const item = value(record, key);
  return typeof item === "string" || typeof item === "number"
    ? String(item)
    : fallback;
};

export function OrganizationRecords({
  organizationId,
  resource,
  page,
  onPageChange,
}: {
  organizationId: string;
  resource: OrganizationRelatedResource;
  page: number;
  onPageChange: (page: number) => void;
}) {
  useT();
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search);
  const teamResource = resource === "members" || resource === "invitations";
  const query = useQuery({
    queryKey: organizationsQueryKeys.records(organizationId, resource, page, debouncedSearch),
    queryFn: ({ signal }) =>
      organizationsApi.records(
        organizationId,
        resource,
        page,
        teamResource ? debouncedSearch : undefined,
        signal,
      ),
  });
  const searchField = teamResource ? (
    <label className="field">
      <span>{tr("organizations:organizationRecords.search", { value: humanize(resource) })}</span>
      <input
        type="search"
        value={search}
        onChange={(event) => {
          setSearch(event.target.value);
          onPageChange(1);
        }}
      />
    </label>
  ) : null;
  return (
    <>
      {searchField}
      {query.isPending ? (
        <SectionLoadingState label={tr("organizations:organizationRecords.loading", { value: humanize(resource) })} />
      ) : query.error ? (
        <ErrorState
          error={query.error}
          message={query.error.message}
          onRetry={() => void query.refetch()}
        />
      ) : (
        <AdminDataTable
          emptyIcon={
            {
              members: UsersRound,
              invitations: Mail,
              jobs: BriefcaseBusiness,
              applications: ClipboardList,
              invoices: ReceiptText,
              payments: CreditCard,
              activity: Activity,
            }[resource]
          }
          label={humanize(resource)}
          items={query.data.items}
          rowKey={(record) =>
            text(record, "id") +
            text(record, "created_at") +
            text(record, "user_id")
          }
          columns={recordColumns(resource)}
          pagination={query.data.pagination}
          paginationBusy={query.isPlaceholderData}
          onPageChange={onPageChange}
          emptyTitle={tr("organizations:organizationRecords.no", { value: humanize(resource) })}
          emptyMessage={tr("organizations:organizationRecords.noLinkedRecordsAreAvailableFor")}
        />
      )}
    </>
  );
}

function recordColumns(
  resource: OrganizationRelatedResource,
): AdminDataColumn<AdminRelatedRecord>[] {
  if (resource === "members")
    return [
      {
        key: "member",
        label: tr("organizations:recordColumns.member"),
        render: (record) => (
          <>
            <strong>
              {text(record, "first_name")} {text(record, "last_name")}
            </strong>
            <small>{text(record, "email")}</small>
          </>
        ),
      },
      {
        key: "role",
        label: tr("organizations:recordColumns.storedRole"),
        render: (record) => humanize(text(record, "role")),
      },
      {
        key: "status",
        label: tr("organizations:recordColumns.status"),
        render: (record) => <StatusPill value={text(record, "status")} />,
      },
      {
        key: "joined",
        label: tr("organizations:recordColumns.joined"),
        render: (record) => formatDate(text(record, "joined_at"), true),
      },
      {
        key: "account",
        label: "",
        render: (record) => (
          <DetailLink to={`/admin/users/${text(record, "user_id")}`}>{tr("organizations:recordColumns.open")}</DetailLink>
        ),
      },
    ];
  if (resource === "invitations")
    return [
      {
        key: "email",
        label: tr("organizations:recordColumns.email"),
        render: (record) => <strong>{text(record, "email")}</strong>,
      },
      {
        key: "role",
        label: tr("organizations:recordColumns.invitedRole"),
        render: (record) => humanize(text(record, "role")),
      },
      {
        key: "expires",
        label: tr("organizations:recordColumns.expires"),
        render: (record) => formatDate(text(record, "expires_at"), true),
      },
      {
        key: "created",
        label: tr("organizations:recordColumns.invited"),
        render: (record) => formatDate(text(record, "created_at"), true),
      },
    ];
  if (resource === "jobs")
    return [
      {
        key: "job",
        label: tr("organizations:recordColumns.vacancy"),
        render: (record) => <strong>{text(record, "title")}</strong>,
      },
      {
        key: "status",
        label: tr("organizations:recordColumns.status"),
        render: (record) => <StatusPill value={text(record, "status")} />,
      },
      {
        key: "vacancies",
        label: tr("organizations:recordColumns.openings"),
        render: (record) => text(record, "vacancy_count"),
      },
      {
        key: "deadline",
        label: tr("organizations:recordColumns.deadline"),
        render: (record) =>
          formatDate(text(record, "application_deadline"), true),
      },
      {
        key: "created",
        label: tr("organizations:recordColumns.created"),
        render: (record) => formatDate(text(record, "created_at"), true),
      },
    ];
  if (resource === "applications")
    return [
      {
        key: "applicant",
        label: tr("organizations:recordColumns.applicant"),
        render: (record) => (
          <>
            <strong>{text(record, "applicant_name")}</strong>
            <small>#{text(record, "applicant_id")}</small>
          </>
        ),
      },
      {
        key: "job",
        label: tr("organizations:recordColumns.job"),
        render: (record) => text(record, "job_title"),
      },
      {
        key: "status",
        label: tr("organizations:recordColumns.status"),
        render: (record) => <StatusPill value={text(record, "status")} />,
      },
      {
        key: "applied",
        label: tr("organizations:recordColumns.applied"),
        render: (record) => formatDate(text(record, "applied_at"), true),
      },
      {
        key: "account",
        label: "",
        render: (record) => (
          <DetailLink to={`/admin/users/${text(record, "applicant_id")}`}>{tr("organizations:recordColumns.applicant")}</DetailLink>
        ),
      },
    ];
  if (resource === "invoices")
    return [
      {
        key: "invoice",
        label: tr("organizations:recordColumns.invoice"),
        render: (record) => (
          <>
            <strong>{text(record, "number")}</strong>
            <small>{text(record, "id")}</small>
          </>
        ),
      },
      {
        key: "status",
        label: tr("organizations:recordColumns.status"),
        render: (record) => (
          <StatusPill value={text(record, "status")} domain="invoice" />
        ),
      },
      {
        key: "total",
        label: tr("organizations:recordColumns.total"),
        render: (record) =>
          formatMoney(
            Number(value(record, "total") ?? 0),
            text(record, "currency", "USD"),
          ),
      },
      {
        key: "remaining",
        label: tr("organizations:recordColumns.remaining"),
        render: (record) =>
          formatMoney(
            Number(value(record, "amount_remaining") ?? 0),
            text(record, "currency", "USD"),
          ),
      },
      {
        key: "created",
        label: tr("organizations:recordColumns.created"),
        render: (record) => formatDate(text(record, "created_at"), true),
      },
    ];
  if (resource === "payments")
    return [
      {
        key: "payment",
        label: tr("organizations:recordColumns.payment"),
        render: (record) => (
          <>
            <strong>{text(record, "id")}</strong>
            <small>{humanize(text(record, "kind"))}</small>
          </>
        ),
      },
      {
        key: "status",
        label: tr("organizations:recordColumns.status"),
        render: (record) => <StatusPill value={text(record, "status")} />,
      },
      {
        key: "amount",
        label: tr("organizations:recordColumns.amount"),
        render: (record) =>
          formatMoney(
            Number(value(record, "amount") ?? 0),
            text(record, "currency", "USD"),
          ),
      },
      {
        key: "failure",
        label: tr("organizations:recordColumns.failure"),
        render: (record) => text(record, "failure_code"),
      },
      {
        key: "created",
        label: tr("organizations:recordColumns.created"),
        render: (record) => formatDate(text(record, "created_at"), true),
      },
    ];
  return [
    {
      key: "action",
      label: tr("organizations:recordColumns.action"),
      render: (record) => <strong>{humanize(text(record, "action"))}</strong>,
    },
    {
      key: "actor",
      label: tr("organizations:recordColumns.actor"),
      render: (record) => text(record, "actor_id"),
    },
    {
      key: "request",
      label: tr("organizations:recordColumns.requestId"),
      render: (record) => <code>{text(record, "request_id")}</code>,
    },
    {
      key: "created",
      label: tr("organizations:recordColumns.date"),
      render: (record) => formatDate(text(record, "created_at"), true),
    },
  ];
}
