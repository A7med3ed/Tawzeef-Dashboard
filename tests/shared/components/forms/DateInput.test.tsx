import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, expect, it } from "vitest";
import { DateInput } from "@/shared/components/forms/DateInput";

afterEach(cleanup);

it.each([
  ["date", "2026-11-13", "2026-11-14"],
  ["month", "2026-11", "2026-12"],
  ["datetime-local", "2026-11-13T20:45", "2026-11-14T09:30"],
] as const)(
  "preserves native %s values and form submission",
  (type, initial, next) => {
    function Example() {
      const [value, setValue] = useState<string>(initial);
      return (
        <form aria-label="Example">
          <label>
            When
            <DateInput
              type={type}
              name="when"
              value={value}
              onChange={(event) => setValue(event.target.value)}
            />
          </label>
        </form>
      );
    }
    render(<Example />);
    const input = screen.getByLabelText("When");
    expect(input).toHaveAttribute("type", type);
    fireEvent.change(input, { target: { value: next } });
    expect(input).toHaveValue(next);
    expect(
      new FormData(screen.getByRole("form") as HTMLFormElement).get("when"),
    ).toBe(next);
  },
);

it("keeps empty inputs controlled and preserves date constraints and disabled behavior", () => {
  render(
    <form aria-label="Example">
      <label>
        Deadline
        <DateInput
          name="deadline"
          min="2026-11-13"
          max="2026-12-31"
          required
          disabled
          aria-invalid="true"
        />
      </label>
    </form>,
  );
  const input = screen.getByLabelText(/^Deadline/);
  expect(input).toHaveAccessibleName("Deadline");
  expect(input).toHaveValue("");
  expect(input).toBeDisabled();
  expect(input).toHaveAttribute("min", "2026-11-13");
  expect(input).toHaveAttribute("max", "2026-12-31");
  expect(input).toHaveAttribute("required");
  expect(input).toHaveAttribute("aria-invalid", "true");
  expect(
    new FormData(screen.getByRole("form") as HTMLFormElement).has("deadline"),
  ).toBe(false);
});
