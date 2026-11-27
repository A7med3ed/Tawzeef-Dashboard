import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { applicationsApi, type AdminApplication } from "@/modules/applications/api/applicationsApi";
import { ApplicationsPage } from "@/modules/applications/pages/ApplicationsPage";
import { apiImage } from "@/shared/api/client";

vi.mock("@/modules/applications/api/applicationsApi", async (original) => ({ ...await original<typeof import("@/modules/applications/api/applicationsApi")>(), applicationsApi: { list: vi.fn() } }));
vi.mock("@/shared/api/client", () => ({ apiClient: vi.fn(), apiEnvelope: vi.fn(), apiImage: vi.fn() }));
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
    vi.mocked(apiImage).mockResolvedValue(new Blob(["photo"], { type: "image/png" }));
    vi.mocked(applicationsApi.list).mockResolvedValue({ items: [application, { ...application, id: "application-2", applicant: { ...application.applicant!, avatar_file_id: null } }], pagination: undefined });
    render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter initialEntries={["/admin/applications?job_id=job-1"]}><ApplicationsPage /></MemoryRouter></QueryClientProvider>);
    await waitFor(() => expect(document.querySelector("img")).toHaveAttribute("src", "blob:candidate-photo"));
    expect(apiImage).toHaveBeenCalledTimes(1);
    expect(apiImage).toHaveBeenCalledWith("/admin/applications/application-1/avatar?v=7", expect.any(AbortSignal));
    expect(screen.getByRole("region", { name: "Applied filters" })).toHaveTextContent("Job: job-1");
    expect(applicationsApi.list).toHaveBeenCalledWith(expect.objectContaining({ job_id: "job-1" }), expect.any(AbortSignal));
    expect(document.querySelectorAll(".application-person__avatar")[1]).toHaveTextContent("AB");
  });
});
