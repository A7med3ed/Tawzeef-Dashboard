export function supportLinkedHref(
  type: string,
  record: Record<string, unknown>,
): string | null {
  const id = String(record.public_id ?? record.id ?? "");
  switch (type) {
    case "user":
      return id ? `/admin/users/${encodeURIComponent(id)}` : null;
    case "organization":
      return id ? `/admin/organizations/${encodeURIComponent(id)}` : null;
    case "job":
      return id ? `/admin/jobs/${encodeURIComponent(id)}` : null;
    case "application":
      return id ? `/admin/applications/${encodeURIComponent(id)}` : null;
    case "invoice":
      return id ? `/admin/billing/invoices/${encodeURIComponent(id)}` : null;
    case "privacy_request":
      return record.user_id
        ? `/admin/privacy?view=deletion-requests&user_id=${encodeURIComponent(String(record.user_id))}`
        : null;
    default:
      return null;
  }
}
