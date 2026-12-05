import { describe, expect, it } from "vitest";
import { permissionsForAccount, tabsForAccount } from "@/modules/users/utils/presentation/userPresentation";
import { userRoleLabel } from "@/modules/users/utils/presentation/employerLabel";

describe("user role presentation", () => {
  it("gives platform administrator access priority over the original account type", () => {
    expect(userRoleLabel({ account_type: "employer", role: "admin" }, "recruiter")).toBe("Platform Administrator");
    expect(userRoleLabel({ account_type: "job_seeker", role: "admin" })).toBe("Platform Administrator");
  });

  it("shows actual employer organization roles and keeps them distinct from platform administrators", () => {
    expect(userRoleLabel({ account_type: "employer", role: "employer" }, "admin")).toBe("Employer (Organization Administrator)");
    expect(userRoleLabel({ account_type: "employer", role: "employer" }, "owner")).toBe("Employer (Owner)");
    expect(userRoleLabel({ account_type: "employer", role: "employer" }, "reviewer")).toBe("Employer (Reviewer)");
    expect(userRoleLabel({ account_type: "employer", role: null })).toBe("Employer");
    expect(userRoleLabel({ account_type: "job_seeker", role: "job_seeker" })).toBe("Job seeker");
  });
});

describe("user detail tabs", () => {
  it("shows job seeker activity without an organization tab", () => {
    const ids = tabsForAccount("job_seeker", 0, 3, 2).map((tab) => tab.id);
    expect(ids).toContain("profile");
    expect(ids).toContain("applications");
    expect(ids).not.toContain("organizations");
  });

  it("shows organization context for employers", () => {
    const ids = tabsForAccount("employer", 2, 0, 0).map((tab) => tab.id);
    expect(ids).toContain("organizations");
    expect(ids).not.toContain("profile");
    expect(ids).not.toContain("saved");
  });
});

describe("direct permission choices", () => {
  it("limits a job seeker to relevant capabilities", () => {
    const permissions = permissionsForAccount("job_seeker", "job_seeker");
    expect(permissions).toContain("applications.withdraw");
    expect(permissions).not.toContain("organizations.members.manage");
    expect(permissions).not.toContain("users.assign_role");
  });

  it("uses the current admin role for an admin assigned to a public account", () => {
    expect(permissionsForAccount("job_seeker", "admin")).toContain("users.assign_role");
  });
});
