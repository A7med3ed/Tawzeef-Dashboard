import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { ResponsiveSelect } from "@/shared/components/forms/ResponsiveSelect";

afterEach(cleanup);

function Example() {
  const [size, setSize] = useState("");
  return <label>Organization size
    <ResponsiveSelect mobileTitle="Select organization size" name="size" onChange={(event) => setSize(event.target.value)} value={size}>
      <option value="">Not set</option>
      <option>1-10</option>
      <option>11-50</option>
    </ResponsiveSelect>
    <output>{size}</output>
  </label>;
}

describe("responsive select", () => {
  it("flattens grouped employer roles and preserves disabled owner options in the modal", () => {
    render(<ResponsiveSelect mobileTitle="Select role" value="organization:recruiter"><optgroup label="Platform"><option value="admin">Platform Admin</option></optgroup><optgroup label="Employer"><option disabled value="organization:owner">Employer (Owner)</option><option value="organization:recruiter">Employer (Recruiter)</option><option value="organization:reviewer">Employer (Reviewer)</option></optgroup></ResponsiveSelect>);
    fireEvent.click(screen.getByRole("button", { name: "Select role: Employer (Recruiter)" }));
    const modal = within(screen.getByRole("dialog"));
    expect(modal.getAllByRole("option")).toHaveLength(4);
    expect(modal.getByRole("option", { name: "Employer (Owner)" })).toBeDisabled();
    expect(modal.getByRole("option", { name: "Employer (Reviewer)" })).toBeInTheDocument();
  });
  it("updates the controlled select through the mobile selection modal", () => {
    render(<Example />);
    fireEvent.click(screen.getByRole("button", { name: "Select organization size: Not set" }));
    expect(screen.getByRole("dialog", { name: "Select organization size" })).toBeInTheDocument();
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("option", { name: "11-50" }));
    expect(screen.getByRole("combobox")).toHaveValue("11-50");
    expect(screen.getByRole("status")).toHaveTextContent("11-50");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
