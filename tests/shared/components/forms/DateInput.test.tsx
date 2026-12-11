import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { afterEach, expect, it } from "vitest";
import { DateInput } from "@/shared/components/forms/DateInput";

afterEach(cleanup);

function pick(group: HTMLElement, name: string, value: string) {
  fireEvent.change(within(group).getByRole("combobox", { name }), { target: { value } });
}

it.each([
  ["date", "2026-11-13", "2026-11-14", [["Day", "14"]]],
  ["month", "2026-11", "2026-12", [["Month", "12"]]],
  ["datetime-local", "2026-11-13T20:45", "2026-11-14T09:30", [["Day", "14"], ["Hour", "09"], ["Minute", "30"]]],
] as const)(
  "picks %s values from dropdowns and keeps form submission",
  (type, initial, next, steps) => {
    function Example() {
      const [value, setValue] = useState<string>(initial);
      return (
        <form aria-label="Example">
          <DateInput aria-label="When" type={type} name="when" value={value} onChange={(event) => setValue(event.target.value)} />
          <output>{value}</output>
        </form>
      );
    }
    render(<Example />);
    const group = screen.getByRole("group", { name: "When" });
    for (const [name, value] of steps) pick(group, name, value);
    expect(screen.getByRole("status")).toHaveTextContent(next);
    expect(new FormData(screen.getByRole("form") as HTMLFormElement).get("when")).toBe(next);
    expect(within(group).queryByRole("textbox")).not.toBeInTheDocument();
  },
);

it("emits a value only once the date is complete and limits choices to min and max", () => {
  const values: string[] = [];
  function Example() {
    const [value, setValue] = useState("");
    return <DateInput aria-label="Deadline" min="2026-11-13" max="2026-12-31" value={value} onChange={(event) => { values.push(event.target.value); setValue(event.target.value); }} />;
  }
  render(<Example />);
  const group = screen.getByRole("group", { name: "Deadline" });
  const years = within(within(group).getByRole("combobox", { name: "Year" })).getAllByRole("option").map((option) => option.textContent);
  expect(years).toEqual(["Year", "2026"]);
  pick(group, "Year", "2026");
  expect(within(group).getByRole("option", { name: "October" })).toBeDisabled();
  pick(group, "Month", "11");
  expect(values).toEqual([]);
  expect(within(group).getByRole("option", { name: "12" })).toBeDisabled();
  pick(group, "Day", "20");
  expect(values).toEqual(["2026-11-20"]);
});

it("supports disabled and invalid states", () => {
  render(<DateInput aria-label="Deadline" disabled aria-invalid="true" />);
  const selects = within(screen.getByRole("group", { name: "Deadline" })).getAllByRole("combobox");
  expect(selects).toHaveLength(3);
  for (const select of selects) {
    expect(select).toBeDisabled();
    expect(select).toHaveAttribute("aria-invalid", "true");
  }
});
