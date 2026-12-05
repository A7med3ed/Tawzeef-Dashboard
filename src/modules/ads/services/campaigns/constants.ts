import type { SponsoredAdPlacement } from "@/shared/services/generated/types.gen";
export const placements: Record<
  SponsoredAdPlacement,
  { label: string; location: string; compact?: boolean }
> = {
  jobseeker_home: {
    label: "Jobseeker home",
    location: "Between Recommended Jobs and Learning.",
  },
  jobseeker_job_search: {
    label: "Job search",
    location:
      "After the first three results, or after the last result on shorter pages.",
    compact: true,
  },
  jobseeker_courses: { label: "Courses", location: "Below the course grid." },
  jobseeker_saved_jobs: {
    label: "Saved jobs",
    location: "Below the saved jobs list when it has results.",
    compact: true,
  },
  employer_home: {
    label: "Employer dashboard",
    location: "Below vacancies and recent activity.",
  },
  employer_vacancies: {
    label: "Vacancies",
    location: "Below the vacancy list and pagination.",
    compact: true,
  },
  employer_applicants: {
    label: "Applicants",
    location:
      "Below the applicant list and pagination once a vacancy is selected.",
    compact: true,
  },
  employer_subscription_plans: {
    label: "Subscription plans",
    location: "Below the plan comparison.",
  },
};

export const placementOptions = Object.keys(
  placements,
) as SponsoredAdPlacement[];
