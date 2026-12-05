import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "@/shared/services/client";
import { loadReferenceLabels, useReferenceLabels } from "@/shared/hooks/references/useReferenceLabels";

vi.mock("@/shared/services/client", () => ({ apiClient: vi.fn() }));
afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe("safe reference labels", () => {
  it("skips empty IDs and batches valid deduplicated IDs without loading a catalog", async () => {
    vi.mocked(apiClient).mockResolvedValue({ items: [] });
    await loadReferenceLabels("skills", [0, -1, NaN]);
    expect(apiClient).not.toHaveBeenCalled();
    await loadReferenceLabels("skills", [1, ...Array.from({ length: 101 }, (_, i) => i + 1)]);
    expect(apiClient).toHaveBeenCalledTimes(2);
    const first = new URL(String(vi.mocked(apiClient).mock.calls[0]![0]), "http://localhost");
    expect(first.pathname).toBe("/references/skills");
    expect(first.searchParams.getAll("ids[]")).toHaveLength(100);
    expect(first.searchParams.get("per_page")).toBe("100");
  });
  it("resolves names for job readers without requesting admin catalog access", async () => {
    vi.mocked(apiClient).mockResolvedValue({ items: [{ id: 42, name_en: "React" }] });
    function Labels() { const labels = useReferenceLabels("skills", [42]); return <span>{labels.label(42)}</span>; }
    render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><Labels /></QueryClientProvider>);
    expect(await screen.findByText("React")).toBeInTheDocument();
    expect(apiClient).toHaveBeenCalledWith("/references/skills?per_page=100&ids%5B%5D=42", expect.objectContaining({ signal: expect.any(AbortSignal) }));
  });
  it("shows an honest fallback when a referenced label is unavailable", async () => {
    vi.mocked(apiClient).mockRejectedValue(new Error("Unavailable"));
    function Labels() { const labels = useReferenceLabels("skills", [42]); return <span>{labels.label(42)}</span>; }
    render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><Labels /></QueryClientProvider>);
    expect(await screen.findByText("Unavailable skills (#42)")).toBeInTheDocument();
  });
});
