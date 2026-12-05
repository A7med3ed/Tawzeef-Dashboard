import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { apiClient, apiEnvelope } from "@/shared/services/client";
import { ReferenceSelect } from "@/shared/components/forms/ReferenceSelect";

vi.mock("@/shared/services/client", () => ({ apiClient: vi.fn(), apiEnvelope: vi.fn() }));
afterEach(() => { cleanup(); vi.clearAllMocks(); });
describe("named reference selection", () => {
  it("loads only the selected label until opened, paginates options and retains the selected name", async () => {
    vi.mocked(apiClient).mockResolvedValue({ items: [{ id: 5, name_en: "Software" }] });
    vi.mocked(apiEnvelope).mockImplementation(async (raw) => {
      const page = new URL(String(raw), "http://localhost").searchParams.get("page");
      return { data: { items: page === "2" ? [{ id: 6, name_en: "Healthcare" }] : [{ id: 5, name_en: "Software" }] }, meta: { pagination: { current_page: Number(page), per_page: 20, last_page: 2, total: 21 } } } as never;
    });
    function Field() { const [value, setValue] = useState("5"); return <ReferenceSelect type="industries" label="Industry" required value={value} onChange={setValue} />; }
    render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><Field /></QueryClientProvider>);
    const trigger = await screen.findByRole("button", { name: "Industry: Software" }, { timeout: 5000 });
    expect(apiEnvelope).not.toHaveBeenCalled();
    fireEvent.click(trigger);
    await screen.findByRole("option", { name: "Software" });
    fireEvent.click(screen.getByRole("button", { name: /Next/ }));
    fireEvent.click(await screen.findByRole("option", { name: "Healthcare" }));
    expect(await screen.findByRole("button", { name: "Industry: Healthcare" })).toBeInTheDocument();
    expect(apiEnvelope).toHaveBeenLastCalledWith("/references/industries?search=&page=2&per_page=20", expect.any(Object));
  });
  it("supports clearing an optional country without fetching all catalog pages", async () => {
    vi.mocked(apiClient).mockResolvedValue({ countries: [], cities: [] });
    const change = vi.fn();
    render(<QueryClientProvider client={new QueryClient()}><ReferenceSelect type="countries" label="Country" value="" onChange={change} /></QueryClientProvider>);
    expect(apiClient).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Country: Not selected" }));
    await waitFor(() => expect(apiClient).toHaveBeenCalledTimes(1));
    expect(apiClient).toHaveBeenCalledWith("/references/locations?catalog=administrative-v2", expect.objectContaining({ suppressUnauthorizedEvent: true }));
    expect(apiEnvelope).not.toHaveBeenCalled();
    fireEvent.click(await screen.findByRole("option", { name: "Not specified" }));
    expect(change).toHaveBeenCalledWith("");
  });
});
