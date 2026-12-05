import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { JobsPage } from "@/modules/jobs/pages/list/JobsPage";
import { jobsApi, type AdminJob } from "@/modules/jobs/services/jobsApi";
import { apiClient } from "@/shared/services/client";
import { locationFixture } from "../../../../support/locationFixture";
vi.mock("@/modules/jobs/services/jobsApi", () => ({ jobsApi: { list: vi.fn() } }));
vi.mock("@/shared/services/client", () => ({ apiClient: vi.fn() }));
beforeEach(() => {
  vi.mocked(apiClient).mockResolvedValue(locationFixture);
  vi.mocked(jobsApi.list).mockResolvedValue({ items: [], pagination: { current_page: 1, per_page: 20, total: 0, last_page: 1 } });
});
afterEach(() => { cleanup(); vi.clearAllMocks(); });
it("restores named country/region filters, scopes changes and applies canonical URL/API values", async () => {
  function Page() { const location = useLocation(); return <><JobsPage /><output aria-label="Current query string">{location.search}</output></>; }
  render(<QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={["/admin/jobs?country_id=1&city=Cairo&page=3"]}><Page /></MemoryRouter></QueryClientProvider>);
  fireEvent.click(await screen.findByRole("button", { name: "Country: Egypt" }, { timeout: 5000 }));
  fireEvent.click(await screen.findByRole("option", { name: "Saudi Arabia" }));
  fireEvent.click(screen.getByRole("button", { name: "Governorate / region: Not selected" }));
  fireEvent.click(await screen.findByRole("option", { name: "Riyadh" }));
  fireEvent.click(screen.getByRole("button", { name: "Apply" }));
  await waitFor(() => expect(jobsApi.list).toHaveBeenLastCalledWith(expect.objectContaining({ country_id: "2", city: "Riyadh", page: 1 }), expect.any(AbortSignal)));
  expect(screen.getByRole("status", { name: "Current query string" })).toHaveTextContent("country_id=2");
  expect(screen.getByRole("status", { name: "Current query string" })).toHaveTextContent("city=Riyadh");
  expect(apiClient).toHaveBeenCalledTimes(1);
});

it("shows each vacancy's country and city in the jobs list, including country-only remote jobs", async () => {
  vi.mocked(jobsApi.list).mockResolvedValue({
    items: [
      { id: "one", title: "Local vacancy", organization: { name: "Foreign organization", verified: false }, country_id: 1, city: "Cairo", workplace_type: "hybrid", status: "published" },
      { id: "two", title: "Remote vacancy", organization: { name: "Another organization", verified: false }, country_id: 2, city: null, workplace_type: "remote", status: "published" },
    ] as AdminJob[],
    pagination: { current_page: 1, per_page: 20, total: 2, last_page: 1 },
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><MemoryRouter><JobsPage /></MemoryRouter></QueryClientProvider>);
  expect(await screen.findByRole("columnheader", { name: "Location" }, { timeout: 5000 })).toBeInTheDocument();
  expect(await screen.findByText("Cairo · Egypt")).toBeInTheDocument();
  expect(screen.getByText("Saudi Arabia")).toBeInTheDocument();
  expect(apiClient).toHaveBeenCalledTimes(1);
});
