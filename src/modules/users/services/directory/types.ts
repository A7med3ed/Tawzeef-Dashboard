export type UserFilters = {
  search?: string;
  status?: string;
  role?: string;
  page?: number;
};

export type UserRelatedResource =
  "applications" | "enrollments" | "saved-jobs" | "matches" | "activity";
