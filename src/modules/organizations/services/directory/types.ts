export type OrganizationFilters = {
  search?: string;
  type?: string;
  verification_status?: string;
  lifecycle_status?: string;
  trusted?: string;
  page?: number;
};

export type OrganizationRelatedResource =
  | "members"
  | "invitations"
  | "jobs"
  | "applications"
  | "invoices"
  | "payments"
  | "activity";
