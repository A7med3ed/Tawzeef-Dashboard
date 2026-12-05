export type AuditFilters = {
  action?: string;
  actor_id?: string;
  subject_type?: string;
  subject_id?: string;
  request_id?: string;
  date_from?: string;
  date_to?: string;
  sort?: "created_at" | "action";
  direction?: "asc" | "desc";
  page?: number;
};
