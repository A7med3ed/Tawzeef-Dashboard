import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation, useSearchParams } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";
import { ActiveFilters } from "@/shared/components/filters/ActiveFilters";
import { BackLink, DetailLink } from "@/shared/components/navigation/RecordLink";

afterEach(cleanup);
function List() {
  const location = useLocation();
  const [params] = useSearchParams();
  return <><output>{location.pathname}{location.search}</output><ActiveFilters filters={Object.fromEntries(params)} /><DetailLink to="/admin/jobs/job-1">Open</DetailLink></>;
}
function Detail() { return <BackLink to="/admin/jobs">Back</BackLink>; }
describe("navigation and filter context", () => {
  it("keeps the collection and other filters when removing one applied filter", () => {
    render(<MemoryRouter initialEntries={["/admin/billing?view=payments&status=failed&organization_id=4&page=3"]}><List /></MemoryRouter>);
    expect(screen.getByRole("region", { name: "Applied filters" })).toHaveTextContent("Status: Failed");
    fireEvent.click(screen.getByRole("button", { name: "Remove Organization filter" }));
    expect(screen.getByRole("status")).toHaveTextContent("/admin/billing?view=payments&status=failed");
    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(screen.getByRole("status")).toHaveTextContent("/admin/billing?view=payments");
    expect(screen.queryByRole("region", { name: "Applied filters" })).toBeNull();
  });
  it("returns from details to the selected page with its active filters", () => {
    render(<MemoryRouter initialEntries={["/admin/jobs?status=published&page=3"]}><Routes><Route path="/admin/jobs" element={<List />} /><Route path="/admin/jobs/:jobId" element={<Detail />} /></Routes></MemoryRouter>);
    fireEvent.click(screen.getByRole("link", { name: "Open" }));
    expect(screen.getByRole("link", { name: "Back" })).toHaveAttribute("href", "/admin/jobs?status=published&page=3");
    fireEvent.click(screen.getByRole("link", { name: "Back" }));
    expect(screen.getByRole("status")).toHaveTextContent("/admin/jobs?status=published&page=3");
  });
  it("uses the local fallback for missing or external return paths", () => {
    render(<MemoryRouter initialEntries={[{ pathname: "/admin/jobs/job-1", state: { returnTo: "https://example.com" } }]}><Detail /></MemoryRouter>);
    expect(screen.getByRole("link", { name: "Back" })).toHaveAttribute("href", "/admin/jobs");
  });
});
