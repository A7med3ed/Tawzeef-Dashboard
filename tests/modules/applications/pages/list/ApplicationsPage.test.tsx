import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { applicationsApi, type AdminApplication } from "@/modules/applications/services/applicationsApi";
import { ApplicationsPage } from "@/modules/applications/pages/list/ApplicationsPage";

vi.mock("@/modules/applications/services/applicationsApi", async (original) => ({ ...await original<typeof import("@/modules/applications/services/applicationsApi")>(), applicationsApi: { list: vi.fn(), avatars: vi.fn() } }));
vi.mock("@/shared/services/client", () => ({ apiClient: vi.fn(), apiEnvelope: vi.fn(), apiImage: vi.fn() }));
afterEach(() => { cleanup(); vi.clearAllMocks(); });
const application: AdminApplication = {
  id: "application-1", job_id: "job-1", organization_id: 3, applicant_id: 4, cv_file_id: 5,
  status: "submitted", cover_letter: null, applied_at: "2026-10-01T00:00:00Z",
  viewed_at: null, contacts_accessed_at: null, in_consideration_at: null, rejected_at: null, withdrawn_at: null,
  job: { id: "job-1", title: "Engineer", slug: "engineer" },
  applicant: { id: 4, first_name: "Alex", last_name: "Brown", email: null, phone: null, avatar_file_id: 7 },
  created_at: null, updated_at: null,
};
describe("application list avatars and contextual filters", () => {
  it("loads the protected photo from list metadata without needing a full profile", async () => {
    Object.defineProperty(URL, "createObjectURL", { configurable: true, value: vi.fn(() => "blob:candidate-photo") });
    Object.defineProperty(URL, "revokeObjectURL", { configurable: true, value: vi.fn() });
    vi.mocked(applicationsApi.avatars).mockResolvedValue({ avatars: [{ application_id: application.id, mime_type: "image/png", content_base64: btoa("photo") }], deferred_application_ids: [] });
    vi.mocked(applicationsApi.list).mockResolvedValue({ items: [application, { ...application, id: "application-2", applicant: { ...application.applicant!, avatar_file_id: null } }], pagination: undefined });
    render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter initialEntries={["/admin/applications?job_id=job-1"]}><ApplicationsPage /></MemoryRouter></QueryClientProvider>);
    await waitFor(() => expect(document.querySelector("img")).toHaveAttribute("src", "blob:candidate-photo"));
    expect(applicationsApi.avatars).toHaveBeenCalledWith(["application-1"], expect.any(AbortSignal));
    expect(document.querySelectorAll("img")).toHaveLength(1);
    expect(screen.getByRole("region", { name: "Applied filters" })).toHaveTextContent("Job: job-1");
    expect(applicationsApi.list).toHaveBeenCalledWith(expect.objectContaining({ job_id: "job-1" }), expect.any(AbortSignal));
    expect(document.querySelectorAll(".application-person__avatar")[1]).toHaveTextContent("AB");
  });
});
