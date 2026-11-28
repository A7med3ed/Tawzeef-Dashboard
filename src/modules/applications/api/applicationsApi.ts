import { apiClient, apiEnvelope } from "@/shared/api/client";
import type { ApplicationProfessionalProfile, Pagination } from "@/shared/api/generated/types.gen";
import { queryString } from "@/shared/lib/format";

export type ApplicationFilters = { search?: string; status?: string; job_id?: string; organization_id?: string; candidate_id?: string; applied_from?: string; applied_to?: string; page?: number };
export type AdminApplication = {
  id: string; job_id: string; organization_id: number; applicant_id: number; cv_file_id: number; status: string; cover_letter: string | null; applied_at: string;
  viewed_at: string | null; contacts_accessed_at: string | null; in_consideration_at: string | null; rejected_at: string | null; withdrawn_at: string | null;
  job: { id: string; title: string; slug: string; skill_ids?: number[] };
  applicant: null | { id: number; first_name: string; last_name: string; email: string | null; phone: string | null; avatar_file_id?: number | null; profile?: ApplicationProfessionalProfile };
  history?: Array<{ id: number; actor_id: number | null; from_status: string | null; to_status: string; note: string | null; admin_override: boolean; occurred_at: string }>;
  answers?: Array<{ question_id: number; prompt: string; type: string; required: boolean; options: string[]; answer: string }>;
  allowed_transitions?: string[]; privacy_notice?: string; created_at: string | null; updated_at: string | null;
};

export const applicationsApi = {
  list: async (filters: ApplicationFilters, signal?: AbortSignal) => {
    const response = await apiEnvelope<{ items: AdminApplication[] }>(`/admin/applications${queryString({ ...filters, per_page: 20 })}`, { signal });
    return { items: response.data.items, pagination: response.meta?.pagination as Pagination | undefined };
  },
  detail: (id: string, signal?: AbortSignal) => apiClient<{ application: AdminApplication }>(`/admin/applications/${id}`, { signal }),
  transition: (id: string, status: string, note: string) => apiClient<{ application: AdminApplication }>(`/admin/applications/${id}/transition`, { method: "POST", body: JSON.stringify({ status, note }) }),
};

export function applicationAvatarSource(application: AdminApplication) {
  const avatarId = application.applicant?.avatar_file_id ?? application.applicant?.profile?.avatar_file_id;
  return avatarId ? `/admin/applications/${application.id}/avatar?v=${avatarId}` : undefined;
}
