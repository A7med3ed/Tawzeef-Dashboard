import { apiClient, apiEnvelope, apiUrl } from "@/shared/services/client";
import { listPageFromEnvelope } from "@/shared/services/pagination/listPage";
import {queryString} from "@/shared/utils/filters/queryString";
import type { BillingInvoiceDetail, BillingKind, BillingRecord } from "./types";
export const billingRecordsApi = {
  list: async (
    kind: BillingKind,
    filters: {
      search?: string;
      status?: string;
      provider?: string;
      organization_id?: string;
      page?: number;
    },
    signal?: AbortSignal,
  ) => {
    const response = await apiEnvelope<{ items: BillingRecord[] }>(
      `/admin/billing/${kind}${queryString({ ...filters, per_page: 20 })}`,
      { signal },
    );
    return listPageFromEnvelope(response);
  },
  subscription: (id: string, signal?: AbortSignal) =>
    apiClient<{ subscription: BillingRecord }>(
      `/admin/billing/subscriptions/${id}`,
      { signal },
    ),
  invoice: (id: string, signal?: AbortSignal) =>
    apiClient<{ invoice: BillingInvoiceDetail }>(
      `/admin/billing/invoices/${id}`,
      { signal },
    ),
  invoiceDownloadUrl: (id: string) =>
    apiUrl(`/admin/billing/invoices/${id}/download`),
};
