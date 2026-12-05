import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, useLocation } from "react-router-dom";
import { apiClient } from "@/shared/services/client";
import { CountrySelect, RegionSelect } from "@/shared/components/locations/LocationSelect";
import { LocationText } from "@/shared/components/locations/LocationText";
import { ActiveFilters } from "@/shared/components/filters/ActiveFilters";
import { locationFixture } from "../../../support/locationFixture";

vi.mock("@/shared/services/client", () => ({ apiClient: vi.fn() }));
beforeEach(() => { vi.mocked(apiClient).mockResolvedValue(locationFixture); });
afterEach(() => { cleanup(); vi.clearAllMocks(); });
function mount(children: ReactNode, url = "/admin/jobs") {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}><MemoryRouter initialEntries={[url]}>{children}</MemoryRouter></QueryClientProvider>);
}
describe("shared admin location catalog", () => {
  it("shares one cached public request, searches Arabic and submits canonical names", async () => {
    const change = vi.fn();
    mount(<><CountrySelect value="1" onChange={() => undefined} /><RegionSelect countryId="1" value="Old Town" onChange={change} /><LocationText countryId={1} value="Old Town" /></>);
    expect(await screen.findByRole("button", { name: "Country: Egypt" })).toBeInTheDocument();
    expect(screen.getByText("Old Town · Egypt")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Governorate / region: Old Town" }));
    await screen.findByRole("option", { name: "Dakahlia" });
    expect(screen.queryByRole("option", { name: "Old Town" })).toBeNull();
    expect(screen.queryByRole("option", { name: "Riyadh" })).toBeNull();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "الدقهلية" } });
    fireEvent.click(screen.getByRole("option", { name: "Dakahlia" }));
    expect(change).toHaveBeenCalledWith("Dakahlia");
    expect(apiClient).toHaveBeenCalledTimes(1);
    expect(apiClient).toHaveBeenCalledWith("/references/locations?catalog=administrative-v2", expect.objectContaining({ suppressUnauthorizedEvent: true }));
  });
  it("exposes all 69 regions through bounded pages and selects the final region", async () => {
    const change = vi.fn();
    mount(<RegionSelect countryId="4" value="" onChange={change} />);
    fireEvent.click(screen.getByRole("button", { name: "Governorate / region: Not selected" }));
    await screen.findByRole("option", { name: "Region 1" });
    expect(screen.getAllByRole("option")).toHaveLength(21);
    for (let page = 2; page <= 4; page++) fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getAllByRole("option")).toHaveLength(9);
    fireEvent.click(screen.getByRole("option", { name: "Region 69" }));
    expect(change).toHaveBeenCalledWith("Region 69");
    expect(apiClient).toHaveBeenCalledTimes(1);
  });
  it("disables new region selection without a country but preserves and clears a legacy value", () => {
    const change = vi.fn();
    mount(<RegionSelect countryId="" value="Legacy Village" onChange={change} />);
    expect(screen.getByRole("button", { name: "Governorate / region: Legacy Village" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Clear governorate / region" }));
    expect(change).toHaveBeenCalledWith("");
    expect(apiClient).not.toHaveBeenCalled();
  });
  it("keeps the draft intact while retrying failed catalog loading", async () => {
    vi.mocked(apiClient).mockRejectedValue(new Error("Offline"));
    const change = vi.fn();
    mount(<RegionSelect countryId="1" value="Old Town" onChange={change} />);
    fireEvent.click(screen.getByRole("button", { name: "Governorate / region: Old Town" }));
    await screen.findByRole("alert", {}, { timeout: 5000 });
    expect(change).not.toHaveBeenCalled();
    vi.mocked(apiClient).mockResolvedValue(locationFixture);
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    await screen.findByRole("option", { name: "Cairo" });
    expect(screen.getByRole("button", { name: "Governorate / region: Old Town" })).toHaveTextContent("Old Town");
  });
  it("resets country-scoped picker search/page when country changes", async () => {
    function Fields() {
      const [country, setCountry] = useState("4");
      return <><button onClick={() => setCountry("2")}>Change country</button><RegionSelect countryId={country} value="" onChange={() => undefined} /></>;
    }
    mount(<Fields />);
    fireEvent.click(screen.getByRole("button", { name: "Governorate / region: Not selected" }));
    await screen.findByRole("option", { name: "Region 1" });
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    fireEvent.click(screen.getByRole("button", { name: "Close options" }));
    fireEvent.click(screen.getByRole("button", { name: "Change country" }));
    fireEvent.click(screen.getByRole("button", { name: "Governorate / region: Not selected" }));
    expect(await screen.findByRole("option", { name: "Riyadh" })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "Region 21" })).toBeNull();
    expect(apiClient).toHaveBeenCalledTimes(1);
  });
  it("uses named country chips and removes their dependent region and stale page", async () => {
    function Filters() { const location = useLocation(); return <><ActiveFilters filters={{ country_id: "1", city: "Cairo", status: "published" }} /><output>{location.search}</output></>; }
    mount(<Filters />, "/admin/jobs?country_id=1&city=Cairo&status=published&page=3");
    await waitFor(() => expect(screen.getByRole("button", { name: "Remove Country filter" })).toHaveTextContent("Egypt"));
    fireEvent.click(screen.getByRole("button", { name: "Remove Country filter" }));
    expect(screen.getByRole("status")).toHaveTextContent("?status=published");
  });
});
