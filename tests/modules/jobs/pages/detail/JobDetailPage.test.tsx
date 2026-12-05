import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { jobsApi, type AdminJob } from "@/modules/jobs/services/jobsApi";
import { JobDetailPage } from "@/modules/jobs/pages/detail/JobDetailPage";
import { apiClient } from "@/shared/services/client";
import { locationFixture } from "../../../../support/locationFixture";

vi.mock("@/modules/auth/context/sessionContext", () => ({ useAdminSession: () => ({ can: () => false }) }));
vi.mock("@/modules/jobs/services/jobsApi", () => ({ jobsApi: { detail: vi.fn(), moderationOptions: vi.fn() } }));
vi.mock("@/shared/services/client", () => ({ apiClient: vi.fn() }));
afterEach(() => { cleanup(); vi.clearAllMocks(); });
describe("job content reference wiring", () => {
  it("shows skill names and links the vacancy's application queue for read-only administrators", async () => {
    const job: AdminJob = {
      id: "job-1", organization_id: 3, organization: { id: 3, name: "Example", slug: "example", verified: true, trusted: true, active: true },
      title: "Engineer", slug: "engineer", city: "Cairo", country_id: 1, status: "published", employment_type: "full_time", workplace_type: "remote",
      experience_level: "mid", experience_years: 3, experience_years_max: null, vacancy_count: 1, application_deadline: "2026-12-01T00:00:00Z",
      description: "Build services", requirements: null, skill_ids: [42], questions: [], salary_min: null, salary_max: null, currency_id: null, salary_option_id: null,
      published_at: null, paused_at: null, closed_at: null, expired_at: null, status_reason: null, deleted_at: null, created_at: null, updated_at: null,
    };
    vi.mocked(jobsApi.detail).mockResolvedValue({ job });
    vi.mocked(apiClient).mockImplementation(async (raw) => (String(raw).startsWith("/references/locations") ? locationFixture : { items: [{ id: 42, name_en: "TypeScript" }] }) as never);
    render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter initialEntries={["/admin/jobs/job-1"]}><Routes><Route path="/admin/jobs/:jobId" element={<JobDetailPage />} /></Routes></MemoryRouter></QueryClientProvider>);
    expect(await screen.findByText("TypeScript")).toBeInTheDocument();
    expect(await screen.findByText("Cairo · Egypt")).toBeInTheDocument();
    expect(screen.queryByText("Skill #42")).toBeNull();
    expect(screen.getByRole("link", { name: "Open applications" })).toHaveAttribute("href", "/admin/applications?job_id=job-1");
    expect(jobsApi.moderationOptions).not.toHaveBeenCalled();
    expect(apiClient).toHaveBeenCalledWith(expect.stringMatching(/^\/references\/skills\?/), expect.any(Object));
  });
});
