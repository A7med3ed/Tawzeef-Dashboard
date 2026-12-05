import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { OrganizationEditForm } from "@/modules/organizations/components/editor/OrganizationEditForm";
import { organizationsApi } from "@/modules/organizations/services/organizationsApi";
import { apiClient } from "@/shared/services/client";
import type { AdminOrganization } from "@/shared/services/generated/types.gen";
import { locationFixture } from "../../../../support/locationFixture";

vi.mock("@/shared/services/client", async (original) => ({ ...await original<typeof import("@/shared/services/client")>(), apiClient: vi.fn() }));
vi.mock("@/modules/organizations/services/organizationsApi", () => ({ organizationsApi: { update: vi.fn() } }));
const organization = { id: 10, name: "Existing company", type: "company", industry_id: 5, country_id: 1, city: "Legacy Village" } as AdminOrganization;
beforeEach(() => {
  vi.mocked(apiClient).mockImplementation(async (raw) => (String(raw).startsWith("/references/locations") ? locationFixture : { items: [{ id: 5, name_en: "Software" }] }) as never);
  vi.mocked(organizationsApi.update).mockResolvedValue({ organization });
});
afterEach(() => { cleanup(); vi.clearAllMocks(); });
const mount = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><OrganizationEditForm organization={organization} onSaved={async () => undefined} /></QueryClientProvider>);
describe("organization location editing", () => {
  it("preserves legacy locations when loading or editing unrelated fields", async () => {
    mount();
    await screen.findByRole("button", { name: "Country: Egypt" });
    expect(screen.getByRole("button", { name: "Governorate / region: Legacy Village" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Save organization profile" }));
    await waitFor(() => expect(organizationsApi.update).toHaveBeenCalledWith("10", expect.objectContaining({ country_id: 1, city: "Legacy Village" })));
  });
  it("clears the paired region only when country changes, then submits a scoped canonical selection", async () => {
    mount();
    fireEvent.click(await screen.findByRole("button", { name: "Country: Egypt" }));
    fireEvent.click(await screen.findByRole("option", { name: "Saudi Arabia" }));
    const region = await screen.findByRole("button", { name: "Governorate / region: Not selected" });
    expect(region).not.toHaveTextContent("Legacy Village");
    fireEvent.click(region);
    expect(screen.queryByRole("option", { name: "Cairo" })).toBeNull();
    fireEvent.click(await screen.findByRole("option", { name: "Riyadh" }));
    fireEvent.click(screen.getByRole("button", { name: "Save organization profile" }));
    await waitFor(() => expect(organizationsApi.update).toHaveBeenCalledWith("10", expect.objectContaining({ country_id: 2, city: "Riyadh", name: "Existing company" })));
  });
});

