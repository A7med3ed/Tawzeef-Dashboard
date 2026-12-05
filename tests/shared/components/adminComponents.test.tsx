import { UsersRound, ReceiptText } from "lucide-react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AdminDataTable } from "@/shared/components/data/AdminDataTable";
import { DetailTabs } from "@/shared/components/navigation/DetailTabs";

afterEach(cleanup);

describe("admin collection primitives", () => {
  it("renders semantic columns and requests the next backend page", () => {
    const onPageChange = vi.fn();
    render(<AdminDataTable emptyIcon={UsersRound}
      label="Accounts"
      items={[{ id: 7, name: "Omar" }]}
      rowKey={(item) => item.id}
      columns={[{ key: "name", label: "Name", render: (item) => item.name }]}
      pagination={{ current_page: 1, per_page: 10, total: 12, last_page: 2 }}
      onPageChange={onPageChange}
    />);

    expect(screen.getByRole("table")).toHaveTextContent("Omar");
    fireEvent.click(screen.getByRole("button", { name: "Next page" }));
    expect(onPageChange).toHaveBeenCalledWith(2);
  });

  it("renders an empty state without a table", () => {
    render(<AdminDataTable emptyIcon={ReceiptText} items={[]} rowKey={() => "none"} columns={[]} emptyTitle="No invoices" emptyMessage="Nothing billed." />);
    expect(screen.getByText("No invoices")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("exposes the active detail tab and switches by callback", () => {
    const onChange = vi.fn();
    render(<DetailTabs tabs={[{ id: "overview", label: "Overview" }, { id: "jobs", label: "Jobs", count: 3 }]} active="overview" onChange={onChange} />);

    expect(screen.getByRole("button", { name: "Overview" })).toHaveAttribute("aria-current", "page");
    fireEvent.click(screen.getByRole("button", { name: /Jobs/ }));
    expect(onChange).toHaveBeenCalledWith("jobs");
  });
});
