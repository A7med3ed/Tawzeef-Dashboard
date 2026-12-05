import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { SessionContext } from "@/modules/auth/context/sessionContext";
import { usersApi } from "@/modules/users/services/usersApi";
import type { AdminUser, EmployerAccountContext } from "@/shared/services/generated/types.gen";
import { UserRoleEditor } from "@/modules/users/components/editor/UserRoleEditor";

const account = { id: 7, account_type: "employer", role: "employer" } as AdminUser;
const membership = { organization_id: 9, organization_name: "Cairo Hiring", organization_type: "recruitment_agency", membership_id: 11, role: "recruiter" } as EmployerAccountContext;
afterEach(() => { cleanup(); vi.restoreAllMocks(); });
function mount(member: EmployerAccountContext | undefined = membership, can = () => true, self = false, target = account, busy = false) {
  const ask = vi.fn();
  render(<MemoryRouter><SessionContext.Provider value={{ user: null, loading: false, error: null, can, login: vi.fn(), logout: vi.fn(), refresh: vi.fn() }}><UserRoleEditor account={target} membership={member} self={self} busy={busy} ask={ask} /></SessionContext.Provider></MemoryRouter>);
  return ask;
}
it("separates employer organization roles from platform access and saves to the organization endpoint", async () => {
  const role = vi.spyOn(usersApi, "role").mockResolvedValue({ user: account });
  const organizationRole = vi.spyOn(usersApi, "organizationRole").mockResolvedValue({});
  const ask = mount();
  const platform = within(screen.getByRole("form", { name: "Platform access" }));
  const organization = within(screen.getByRole("form", { name: "Employer organization role" }));
  expect(platform.getByRole("combobox")).toHaveValue("employer");
  expect(platform.getAllByRole("option").map((option) => option.textContent)).toEqual(["Platform Administrator", "Employer"]);
  expect(organization.getByRole("combobox")).toHaveValue("recruiter");
  expect(organization.getAllByRole("option").map((option) => option.textContent)).toEqual(["Organization Administrator", "Recruiter", "Reviewer"]);
  fireEvent.change(organization.getByRole("combobox"), { target: { value: "admin" } });
  fireEvent.click(organization.getByRole("button", { name: "Save organization role" }));
  await waitFor(() => expect(ask).toHaveBeenCalled());
  await ask.mock.calls[0]![1]();
  expect(organizationRole).toHaveBeenCalledWith(9, 11, "admin");
  expect(role).not.toHaveBeenCalled();
});
it("keeps ownership changes in the transfer workflow", () => {
  mount({ ...membership, membership_id: null, role: "owner" });
  const organization = within(screen.getByRole("form", { name: "Employer organization role" }));
  expect(organization.getByRole("combobox")).toHaveValue("owner");
  expect(organization.getByRole("combobox")).toBeDisabled();
  expect(screen.getByRole("link", { name: "Ownership transfer queue" })).toHaveAttribute("href", "/admin/organizations/ownership-transfers");
  expect(organization.getByRole("button", { name: "Save organization role" })).toBeDisabled();
  expect(within(screen.getByRole("form", { name: "Platform access" })).getByRole("combobox")).not.toBeDisabled();
});
it("does not allow self role edits", () => {
  mount(membership, () => true, true);
  for (const select of screen.getAllByRole("combobox")) expect(select).toBeDisabled();
  expect(screen.getByRole("button", { name: "Save platform access" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Save organization role" })).toBeDisabled();
});

it("grants platform administrator access through the platform endpoint only", async () => {
  const role = vi.spyOn(usersApi, "role").mockResolvedValue({ user: account });
  const organizationRole = vi.spyOn(usersApi, "organizationRole").mockResolvedValue({});
  const ask = mount();
  fireEvent.change(within(screen.getByRole("form", { name: "Platform access" })).getByRole("combobox"), { target: { value: "admin" } });
  fireEvent.click(screen.getByRole("button", { name: "Save platform access" }));
  await waitFor(() => expect(ask).toHaveBeenCalled());
  await ask.mock.calls[0]![1]();
  expect(role).toHaveBeenCalledWith("7", "admin");
  expect(organizationRole).not.toHaveBeenCalled();
});

it("shows an administrator as platform access, not an employer organization role", () => {
  mount(membership, () => true, false, { ...account, role: "admin" });
  expect(screen.getByRole("combobox")).toHaveValue("admin");
  expect(screen.queryByRole("form", { name: "Employer organization role" })).not.toBeInTheDocument();
  expect(screen.getByText(/Registered account type: Employer/)).toBeInTheDocument();
});

it("offers job seekers only platform administrator or job seeker access", () => {
  mount(membership, () => true, false, { ...account, account_type: "job_seeker", role: "job_seeker" });
  expect(screen.getByRole("combobox")).toHaveValue("job_seeker");
  expect(screen.getAllByRole("option").map((option) => option.textContent)).toEqual(["Platform Administrator", "Job seeker"]);
  expect(screen.queryByRole("form", { name: "Employer organization role" })).not.toBeInTheDocument();
});

it("locks organization editing without its permission, but keeps platform access separate", () => {
  mount(membership, (permission?: string) => permission !== "organizations.members.manage");
  expect(within(screen.getByRole("form", { name: "Platform access" })).getByRole("combobox")).not.toBeDisabled();
  expect(within(screen.getByRole("form", { name: "Employer organization role" })).getByRole("combobox")).toBeDisabled();
});

it("locks both editors while a change is saving", () => {
  mount(membership, () => true, false, account, true);
  for (const select of screen.getAllByRole("combobox")) expect(select).toBeDisabled();
});
