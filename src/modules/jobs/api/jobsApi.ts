import { apiClient, apiEnvelope } from "@/shared/api/client";
import type { Pagination } from "@/shared/api/generated/types.gen";
import { queryString } from "@/shared/lib/format";

export type JobFilters = { search?: string; status?: string; organization_id?: string; country_id?: string; city?: string; workplace_type?: string; employment_type?: string; page?: number };
export type JobHistory = { id: number; from_status: string | null; to_status: string; actor_id: number | null; reason_code: string | null; reason: string | null; occurred_at: string };
export type AdminJob = {
  id: string; organization_id: number; organization: { id: number; name: string; slug: string; active: boolean; verified: boolean; trusted: boolean };
  title: string; slug: string; description: string; requirements: string | null; status: string; employment_type: string; workplace_type: string;
  experience_level: string; experience_years: number; experience_years_max: number | null; country_id: number; city: string | null; vacancy_count: number;
  salary_min: string | null; salary_max: string | null; currency_id: number | null; salary_option_id: number | null; application_deadline: string;
  published_at: string | null; paused_at: string | null; closed_at: string | null; expired_at: string | null; status_reason: string | null; deleted_at: string | null;
  skill_ids: number[]; questions: Array<{ id: number; prompt: string; type: string; required: boolean; options: string[]; position: number }>;
  history?: JobHistory[]; application_summary?: { total: number; by_status: Record<string, number> }; allowed_actions?: { pause: boolean; close: boolean; permanent_delete: boolean };
  created_at: string | null; updated_at: string | null;
};

export const jobsApi = {
  list: async (filters: JobFilters, signal?: AbortSignal) => {
    const response = await apiEnvelope<{ items: AdminJob[] }>(`/admin/jobs${queryString({ ...filters, per_page: 20, sort: "review_priority" })}`, { signal });
    return { items: response.data.items, pagination: response.meta?.pagination as Pagination | undefined };
  },
  detail: (id: string, signal?: AbortSignal) => apiClient<{ job: AdminJob }>(`/admin/jobs/${id}`, { signal }),
  moderationOptions: (signal?: AbortSignal) => apiClient<{ items: Array<{ value: string; label: string }> }>("/admin/jobs/moderation-options", { signal }),
  pause: (id: string, reason_code: string, reason: string) => apiClient<{ job: AdminJob }>(`/admin/jobs/${id}/pause`, { method: "POST", body: JSON.stringify({ reason_code, reason }) }),
  close: (id: string, reason_code: string, reason: string) => apiClient<{ job: AdminJob }>(`/admin/jobs/${id}/close`, { method: "POST", body: JSON.stringify({ reason_code, reason }) }),
  remove: (id: string) => apiClient<{ message: string }>(`/admin/jobs/${id}`, { method: "DELETE" }),
};
