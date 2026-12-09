import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { usersApi } from "@/modules/users/services/usersApi";
import { UsersPage } from "@/modules/users/pages/list/UsersPage";
import type { AdminUser } from "@/shared/services/generated/types.gen";

afterEach(() => { cleanup(); vi.restoreAllMocks(); });
it("displays the effective role first and labels registered account types separately", async () => {
  vi.spyOn(usersApi, "list").mockResolvedValue({ items: [
    { id: 1, first_name: "Platform", last_name: "Manager", role: "admin", account_type: "employer", employer_context: { role: "recruiter" } },
    { id: 2, first_name: "Company", last_name: "Manager", role: "employer", account_type: "employer", employer_context: { role: "admin", organization_type: "company" } },
    { id: 3, first_name: "Job", last_name: "Applicant", role: "job_seeker", account_type: "job_seeker" },
  ] as AdminUser[], pagination: { current_page: 1, per_page: 20, total: 3, last_page: 1 } });
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter><UsersPage /></MemoryRouter></QueryClientProvider>);
  expect(await screen.findByText("Platform Administrator", { selector: "strong" })).toBeInTheDocument();
  expect(screen.getByText("Registered type: Employer")).toBeInTheDocument();
  expect(screen.getByText("Employer (Organization Administrator)", { selector: "strong" })).toBeInTheDocument();
  expect(screen.getByText("Job seeker", { selector: "strong" })).toBeInTheDocument();
  expect(screen.queryByText("Employer (Recruiter)", { selector: "strong" })).not.toBeInTheDocument();
});

it("changing page preserves applied filters and fetches the next backend page", async () => {
  const list = vi.spyOn(usersApi, "list").mockImplementation(async (filters) => ({ items: [], pagination: { current_page: filters.page ?? 1, per_page: 20, total: 45, last_page: 3 } }));
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter initialEntries={["/admin/users?search=Cairo&role=employer_reviewer&status=active"]}><UsersPage /></MemoryRouter></QueryClientProvider>);
  fireEvent.click(await screen.findByRole("button", { name: "Next page" }, { timeout: 5000 }));
  await waitFor(() => expect(list).toHaveBeenLastCalledWith({ search: "Cairo", role: "employer_reviewer", status: "active", page: 2 }, expect.any(AbortSignal)));
  expect(await screen.findByText(/^Page 2 of \d+ · \d+ records$/, { selector: ".pagination span" })).toBeInTheDocument();
  fireEvent.change(screen.getByPlaceholderText("Name, email, or phone"), { target: { value: "Alex" } });
  fireEvent.click(screen.getByRole("button", { name: "Apply" }));
  await waitFor(() => expect(list).toHaveBeenLastCalledWith({ search: "Alex", role: "employer_reviewer", status: "active", page: 1 }, expect.any(AbortSignal)));
});
