import { CalendarDays } from "lucide-react";
import type { InputHTMLAttributes } from "react";

type DateInputProps = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "type" | "value"
> & {
  value?: string;
  placeholder?: string;
  type?: "date" | "month" | "datetime-local";
};

export function DateInput({
  value = "",
  type = "date",
  placeholder = type === "month"
    ? "Choose month"
    : type === "datetime-local"
      ? "Choose date and time"
      : "Choose date",
  className = "",
  ...props
}: DateInputProps) {
  return (
    <span className="date-input" data-empty={!value}>
      <input {...props} className={className} type={type} value={value} />
      {!value ? (
        <span className="date-input__placeholder" aria-hidden="true">
          {placeholder}
        </span>
      ) : null}
      <CalendarDays aria-hidden="true" size={16} />
    </span>
  );
}
