import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("admin realtime configuration", () => {
  it("reads the public key from the variable the env files define", () => {
    const source = readFileSync("src/shared/realtime/adminRealtime.ts", "utf8");
    expect(source).toContain("import.meta.env.VITE_REVERB_APP_KEY");
    expect(source).not.toMatch(/VITE_REVERB_(?!APP_KEY|HOST|PORT|SCHEME)\w+/);
  });
});
