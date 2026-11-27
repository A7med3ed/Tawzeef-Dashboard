import { ApiError, apiClient, apiEnvelope } from "@/shared/api/client";
import type { AdminSponsoredAd, SponsoredAdControl, SponsoredAdMutation, SponsoredAdPlacement } from "@/shared/api/generated/types.gen";

export type AdFields = Omit<SponsoredAdMutation, "image" | "remove_image">;
export type AdAction = SponsoredAdControl["action"];

export const placements: Record<SponsoredAdPlacement, { label: string; location: string; compact?: boolean }> = {
  jobseeker_home: { label: "Jobseeker home", location: "Between Recommended Jobs and Learning." },
  jobseeker_job_search: { label: "Job search", location: "After the first three results, or after the last result on shorter pages.", compact: true },
  jobseeker_courses: { label: "Courses", location: "Below the course grid." },
  jobseeker_saved_jobs: { label: "Saved jobs", location: "Below the saved jobs list when it has results.", compact: true },
  employer_home: { label: "Employer dashboard", location: "Below vacancies and recent activity." },
  employer_vacancies: { label: "Vacancies", location: "Below the vacancy list and pagination.", compact: true },
  employer_applicants: { label: "Applicants", location: "Below the applicant list and pagination once a vacancy is selected.", compact: true },
  employer_subscription_plans: { label: "Subscription plans", location: "Below the plan comparison." },
};

export const placementOptions = Object.keys(placements) as SponsoredAdPlacement[];

export function errorMessages(error: unknown) {
  return error instanceof ApiError ? Object.values(error.errors).flat() : [];
}

export const adsApi = {
  list: (page: number, signal?: AbortSignal) =>
    apiEnvelope<{ items: AdminSponsoredAd[] }>("/admin/ads?page=" + page, { signal }),
  save: (fields: AdFields, existing: AdminSponsoredAd | null, image: File | null, removeImage: boolean) => {
    const payload = new FormData();
    for (const [field, value] of Object.entries(fields)) payload.set(field, value.trim());
    if (image) payload.set("image", image);
    if (removeImage) payload.set("remove_image", "1");
    if (existing) payload.set("revision", String(existing.revision));
    const path = existing ? "/admin/ads/" + encodeURIComponent(existing.id) : "/admin/ads";
    return apiClient<{ ad: AdminSponsoredAd }>(path, { method: "POST", body: payload });
  },
  control: (ad: AdminSponsoredAd, action: AdAction, reason: string) =>
    apiClient<{ ad: AdminSponsoredAd }>("/admin/ads/" + encodeURIComponent(ad.id) + "/status", {
      method: "POST",
      body: JSON.stringify({ action, reason, revision: ad.revision } satisfies SponsoredAdControl),
    }),
};
