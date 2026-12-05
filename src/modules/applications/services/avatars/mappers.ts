import type { AdminApplication } from "../records/types";
export function applicationAvatarSource(application: AdminApplication) {
  const avatarId =
    application.applicant?.avatar_file_id ??
    application.applicant?.profile?.avatar_file_id;
  return avatarId
    ? `/admin/applications/${application.id}/avatar?v=${avatarId}`
    : undefined;
}
