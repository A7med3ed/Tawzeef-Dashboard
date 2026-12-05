import { cleanup, fireEvent, render, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { apiImage } from "@/shared/services/client";
import { DetailAvatar } from "@/shared/components/records/DetailAvatar";

vi.mock("@/shared/services/client", () => ({ apiImage: vi.fn() }));
const createUrl = vi.fn(() => "blob:approved-photo");
const revokeUrl = vi.fn();
const clients: QueryClient[] = [];
function renderWithClient(children: ReactNode, client = new QueryClient({ defaultOptions: { queries: { retry: false } } })) {
  clients.push(client);
  return { ...render(<QueryClientProvider client={client}>{children}</QueryClientProvider>), client };
}
beforeEach(() => {
  Object.defineProperty(URL, "createObjectURL", { configurable: true, value: createUrl });
  Object.defineProperty(URL, "revokeObjectURL", { configurable: true, value: revokeUrl });
  vi.mocked(apiImage).mockResolvedValue(new Blob(["image"], { type: "image/png" }));
});
afterEach(() => { cleanup(); clients.forEach((client) => client.clear()); clients.length = 0; vi.clearAllMocks(); });

describe("authenticated detail header images", () => {
  it("uses the fallback without fetching when no image is assigned", () => {
    const { container } = renderWithClient(<DetailAvatar fallback="AB" />);
    expect(container).toHaveTextContent("AB");
    expect(apiImage).not.toHaveBeenCalled();
  });
  it("loads an assigned image and revokes its local URL on unmount", async () => {
    const { container, unmount } = renderWithClient(<DetailAvatar source="/admin/users/3/avatar?v=7" fallback="AB" />);
    await waitFor(() => expect(container.querySelector("img")).toHaveAttribute("src", "blob:approved-photo"));
    expect(apiImage).toHaveBeenCalledWith("/admin/users/3/avatar?v=7", expect.any(AbortSignal));
    unmount(); expect(revokeUrl).toHaveBeenCalledWith("blob:approved-photo");
  });
  it("reuses the fetched image from the query cache after the row remounts", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const first = renderWithClient(<DetailAvatar source="/admin/applications/1/avatar?v=7" fallback="AB" />, client);
    await waitFor(() => expect(first.container.querySelector("img")).not.toBeNull());
    first.unmount();
    const second = renderWithClient(<DetailAvatar source="/admin/applications/1/avatar?v=7" fallback="AB" />, client);
    await waitFor(() => expect(second.container.querySelector("img")).not.toBeNull());
    expect(apiImage).toHaveBeenCalledTimes(1);
  });
  it("retains the fallback when image access fails", async () => {
    vi.mocked(apiImage).mockRejectedValueOnce(new Error("Missing image"));
    const { container } = renderWithClient(<DetailAvatar source="/admin/organizations/3/logo" fallback="Company" />);
    await waitFor(() => expect(apiImage).toHaveBeenCalled());
    expect(container).toHaveTextContent("Company");
    expect(container.querySelector("img")).toBeNull();
  });
  it("falls back on a broken image and never shows another record's photo", async () => {
    const { container, rerender, client } = renderWithClient(<DetailAvatar source="/admin/users/3/avatar" fallback="AB" />);
    await waitFor(() => expect(container.querySelector("img")).not.toBeNull());
    fireEvent.error(container.querySelector("img")!);
    expect(container).toHaveTextContent("AB");
    vi.mocked(apiImage).mockImplementationOnce(() => new Promise(() => undefined));
    rerender(<QueryClientProvider client={client}><DetailAvatar source="/admin/users/4/avatar" fallback="CD" /></QueryClientProvider>);
    expect(container).toHaveTextContent("CD");
    expect(container.querySelector("img")).toBeNull();
  });
});
