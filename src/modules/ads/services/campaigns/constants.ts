import type { SponsoredAdPlacement } from "@/shared/services/generated/types.gen";
import { tr } from "@/i18n";
export const placements: Record<
  SponsoredAdPlacement,
  { label: string; location: string; compact?: boolean }
> = {
  jobseeker_home: {
    get label() { return tr("ads:constants.jobseekerHome"); },
    get location() { return tr("ads:constants.betweenRecommendedJobsAndLearning"); },
  },
  jobseeker_job_search: {
    get label() { return tr("ads:constants.jobSearch"); },
    get location() { return tr("ads:constants.afterTheFirstThreeResultsOr"); },
    compact: true,
  },
  jobseeker_courses: { get label() { return tr("ads:constants.courses"); }, get location() { return tr("ads:constants.belowTheCourseGrid"); } },
  jobseeker_saved_jobs: {
    get label() { return tr("ads:constants.savedJobs"); },
    get location() { return tr("ads:constants.belowTheSavedJobsListWhen"); },
    compact: true,
  },
  employer_home: {
    get label() { return tr("ads:constants.employerDashboard"); },
    get location() { return tr("ads:constants.belowVacanciesAndRecentActivity"); },
  },
  employer_vacancies: {
    get label() { return tr("ads:constants.vacancies"); },
    get location() { return tr("ads:constants.belowTheVacancyListAndPagination"); },
    compact: true,
  },
  employer_applicants: {
    get label() { return tr("ads:constants.applicants"); },
    get location() { return tr("ads:constants.belowTheApplicantListAndPagination"); },
    compact: true,
  },
  employer_subscription_plans: {
    get label() { return tr("ads:constants.subscriptionPlans"); },
    get location() { return tr("ads:constants.belowThePlanComparison"); },
  },
};

export const placementOptions = Object.keys(
  placements,
) as SponsoredAdPlacement[];
