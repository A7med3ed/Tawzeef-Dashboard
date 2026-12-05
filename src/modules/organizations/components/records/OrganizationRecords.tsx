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
import { useState } from "react";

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
      <span>Search {humanize(resource)}</span>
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
        <SectionLoadingState label={`Loading ${humanize(resource)}…`} />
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
          emptyTitle={`No ${humanize(resource)}`}
          emptyMessage="No linked records are available for this organization."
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
        label: "Member",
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
        label: "Stored role",
        render: (record) => humanize(text(record, "role")),
      },
      {
        key: "status",
        label: "Status",
        render: (record) => <StatusPill value={text(record, "status")} />,
      },
      {
        key: "joined",
        label: "Joined",
        render: (record) => formatDate(text(record, "joined_at"), true),
      },
      {
        key: "account",
        label: "",
        render: (record) => (
          <DetailLink to={`/admin/users/${text(record, "user_id")}`}>
            Open
          </DetailLink>
        ),
      },
    ];
  if (resource === "invitations")
    return [
      {
        key: "email",
        label: "Email",
        render: (record) => <strong>{text(record, "email")}</strong>,
      },
      {
        key: "role",
        label: "Invited role",
        render: (record) => humanize(text(record, "role")),
      },
      {
        key: "expires",
        label: "Expires",
        render: (record) => formatDate(text(record, "expires_at"), true),
      },
      {
        key: "created",
        label: "Invited",
        render: (record) => formatDate(text(record, "created_at"), true),
      },
    ];
  if (resource === "jobs")
    return [
      {
        key: "job",
        label: "Vacancy",
        render: (record) => <strong>{text(record, "title")}</strong>,
      },
      {
        key: "status",
        label: "Status",
        render: (record) => <StatusPill value={text(record, "status")} />,
      },
      {
        key: "vacancies",
        label: "Openings",
        render: (record) => text(record, "vacancy_count"),
      },
      {
        key: "deadline",
        label: "Deadline",
        render: (record) =>
          formatDate(text(record, "application_deadline"), true),
      },
      {
        key: "created",
        label: "Created",
        render: (record) => formatDate(text(record, "created_at"), true),
      },
    ];
  if (resource === "applications")
    return [
      {
        key: "applicant",
        label: "Applicant",
        render: (record) => (
          <>
            <strong>{text(record, "applicant_name")}</strong>
            <small>#{text(record, "applicant_id")}</small>
          </>
        ),
      },
      {
        key: "job",
        label: "Job",
        render: (record) => text(record, "job_title"),
      },
      {
        key: "status",
        label: "Status",
        render: (record) => <StatusPill value={text(record, "status")} />,
      },
      {
        key: "applied",
        label: "Applied",
        render: (record) => formatDate(text(record, "applied_at"), true),
      },
      {
        key: "account",
        label: "",
        render: (record) => (
          <DetailLink to={`/admin/users/${text(record, "applicant_id")}`}>
            Applicant
          </DetailLink>
        ),
      },
    ];
  if (resource === "invoices")
    return [
      {
        key: "invoice",
        label: "Invoice",
        render: (record) => (
          <>
            <strong>{text(record, "number")}</strong>
            <small>{text(record, "id")}</small>
          </>
        ),
      },
      {
        key: "status",
        label: "Status",
        render: (record) => (
          <StatusPill value={text(record, "status")} domain="invoice" />
        ),
      },
      {
        key: "total",
        label: "Total",
        render: (record) =>
          formatMoney(
            Number(value(record, "total") ?? 0),
            text(record, "currency", "USD"),
          ),
      },
      {
        key: "remaining",
        label: "Remaining",
        render: (record) =>
          formatMoney(
            Number(value(record, "amount_remaining") ?? 0),
            text(record, "currency", "USD"),
          ),
      },
      {
        key: "created",
        label: "Created",
        render: (record) => formatDate(text(record, "created_at"), true),
      },
    ];
  if (resource === "payments")
    return [
      {
        key: "payment",
        label: "Payment",
        render: (record) => (
          <>
            <strong>{text(record, "id")}</strong>
            <small>{humanize(text(record, "kind"))}</small>
          </>
        ),
      },
      {
        key: "status",
        label: "Status",
        render: (record) => <StatusPill value={text(record, "status")} />,
      },
      {
        key: "amount",
        label: "Amount",
        render: (record) =>
          formatMoney(
            Number(value(record, "amount") ?? 0),
            text(record, "currency", "USD"),
          ),
      },
      {
        key: "failure",
        label: "Failure",
        render: (record) => text(record, "failure_code"),
      },
      {
        key: "created",
        label: "Created",
        render: (record) => formatDate(text(record, "created_at"), true),
      },
    ];
  return [
    {
      key: "action",
      label: "Action",
      render: (record) => <strong>{humanize(text(record, "action"))}</strong>,
    },
    {
      key: "actor",
      label: "Actor",
      render: (record) => text(record, "actor_id"),
    },
    {
      key: "request",
      label: "Request ID",
      render: (record) => <code>{text(record, "request_id")}</code>,
    },
    {
      key: "created",
      label: "Date",
      render: (record) => formatDate(text(record, "created_at"), true),
    },
  ];
}
