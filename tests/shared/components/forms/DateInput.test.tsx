import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { afterEach, expect, it } from "vitest";
import { DateInput } from "@/shared/components/forms/DateInput";
import { pickDate } from "../../../support/datePicker";

afterEach(cleanup);

function Example({ type, initial, min, max }: { type?: "date" | "month" | "datetime-local"; initial: string; min?: string; max?: string }) {
  const [value, setValue] = useState(initial);
  return (
    <form aria-label="Example">
      <DateInput aria-label="When" type={type} name="when" min={min} max={max} value={value} onChange={(event) => setValue(event.target.value)} />
      <output>{value}</output>
    </form>
  );
}

it("picks a date from the calendar and keeps form submission", () => {
  render(<Example initial="2026-11-13" />);
  const group = screen.getByRole("group", { name: "When" });
  expect(within(group).getByRole("button", { name: /^When: / })).toHaveTextContent("Nov 13, 2026");
  pickDate(group, "2026-11-20");
  expect(screen.getByRole("status")).toHaveTextContent("2026-11-20");
  expect(new FormData(screen.getByRole("form") as HTMLFormElement).get("when")).toBe("2026-11-20");
  expect(within(group).queryByRole("dialog")).not.toBeInTheDocument();
  expect(within(group).queryByRole("textbox")).not.toBeInTheDocument();
});

it("keeps the time in its own dropdown for date-time fields", () => {
  render(<Example type="datetime-local" initial="2026-11-13T20:45" />);
  const group = screen.getByRole("group", { name: "When" });
  pickDate(group, "2026-11-14");
  expect(screen.getByRole("status")).toHaveTextContent("2026-11-14T20:45");
  fireEvent.change(within(group).getByRole("combobox", { name: "Time" }), { target: { value: "09:30" } });
  expect(screen.getByRole("status")).toHaveTextContent("2026-11-14T09:30");
});

it("starts empty date-time fields at 09:00 once a day is picked", () => {
  render(<Example type="datetime-local" initial="" />);
  pickDate(screen.getByRole("group", { name: "When" }), "2026-12-01");
  expect(screen.getByRole("status")).toHaveTextContent("2026-12-01T09:00");
});

it("picks months for month fields", () => {
  render(<Example type="month" initial="2026-11" />);
  const group = screen.getByRole("group", { name: "When" });
  fireEvent.click(within(group).getByRole("button", { name: /^When: / }));
  fireEvent.click(group.querySelector<HTMLButtonElement>('[data-month="2026-12"]')!);
  expect(screen.getByRole("status")).toHaveTextContent("2026-12");
});

it("blocks days outside min and max and clears on request", () => {
  render(<Example initial="2026-11-20" min="2026-11-13" max="2026-11-25" />);
  const group = screen.getByRole("group", { name: "When" });
  fireEvent.click(within(group).getByRole("button", { name: /^When: / }));
  expect(group.querySelector('[data-date="2026-11-12"]')).toBeDisabled();
  expect(group.querySelector('[data-date="2026-11-26"]')).toBeDisabled();
  expect(group.querySelector('[data-date="2026-11-13"]')).toBeEnabled();
  fireEvent.click(within(group).getByRole("button", { name: "Clear" }));
  expect(screen.getByRole("status")).toBeEmptyDOMElement();
});

it("closes with Escape and supports disabled and invalid states", () => {
  const { rerender } = render(<Example initial="2026-11-20" />);
  const group = screen.getByRole("group", { name: "When" });
  fireEvent.click(within(group).getByRole("button", { name: /^When: / }));
  fireEvent.keyDown(within(group).getByRole("dialog"), { key: "Escape" });
  expect(within(group).queryByRole("dialog")).not.toBeInTheDocument();
  rerender(<DateInput aria-label="Deadline" disabled aria-invalid="true" />);
  const trigger = within(screen.getByRole("group", { name: "Deadline" })).getByRole("button");
  expect(trigger).toBeDisabled();
  expect(trigger).toHaveAttribute("aria-invalid", "true");
});
