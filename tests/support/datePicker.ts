import { fireEvent, within } from "@testing-library/react";

/** Opens a DateInput's calendar inside `group` and picks `isoDate` (YYYY-MM-DD), optionally a time (HH:mm). */
export function pickDate(group: HTMLElement, isoDate: string, time?: string) {
  const trigger = group.querySelector<HTMLButtonElement>(".date-picker__trigger");
  if (!trigger) throw new Error("No date picker trigger in group");
  fireEvent.click(trigger);
  const dialog = within(within(group).getByRole("dialog"));
  const [year, month] = isoDate.split("-");
  fireEvent.change(dialog.getByRole("combobox", { name: "Year" }), { target: { value: String(Number(year)) } });
  fireEvent.change(dialog.getByRole("combobox", { name: "Month" }), { target: { value: String(Number(month) - 1) } });
  const day = group.querySelector<HTMLButtonElement>(`[data-date="${isoDate}"]`);
  if (!day) throw new Error(`Day ${isoDate} not shown`);
  fireEvent.click(day);
  if (time) fireEvent.change(within(group).getByRole("combobox", { name: "Time" }), { target: { value: time } });
}
