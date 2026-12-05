import { describe, expect, it } from "vitest";
import { hasEveryPermission, hasPermission } from "@/shared/utils/access/permissions";

describe("permission helpers", () => {
  it("grants only explicitly effective permissions", () => {
    expect(hasPermission(["users.view"], "users.view")).toBe(true);
    expect(hasPermission(["users.view"], "users.suspend")).toBe(false);
    expect(hasPermission(undefined, "users.view")).toBe(false);
  });

  it("requires every permission in a multi-permission check", () => {
    expect(
      hasEveryPermission(
        ["organizations.view", "organizations.verify"],
        ["organizations.view", "organizations.verify"],
      ),
    ).toBe(true);
    expect(
      hasEveryPermission(
        ["organizations.view"],
        ["organizations.view", "organizations.verify"],
      ),
    ).toBe(false);
  });
});
