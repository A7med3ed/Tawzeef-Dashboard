import { cleanup, fireEvent, render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { apiImage } from "@/shared/api/client";
import { DetailAvatar } from "@/shared/components/DetailAvatar";

vi.mock("@/shared/api/client", () => ({ apiImage: vi.fn() }));
const createUrl = vi.fn(() => "blob:approved-photo");
const revokeUrl = vi.fn();
beforeEach(() => {
  Object.defineProperty(URL, "createObjectURL", { configurable: true, value: createUrl });
  Object.defineProperty(URL, "revokeObjectURL", { configurable: true, value: revokeUrl });
  vi.mocked(apiImage).mockResolvedValue(new Blob(["image"], { type: "image/png" }));
});
afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe("authenticated detail header images", () => {
  it("uses the fallback without fetching when no image is assigned", () => {
    const { container } = render(<DetailAvatar fallback="AB" />);
    expect(container).toHaveTextContent("AB");
    expect(apiImage).not.toHaveBeenCalled();
  });
  it("loads an assigned image and revokes its local URL on unmount", async () => {
    const { container, unmount } = render(<DetailAvatar source="/admin/users/3/avatar?v=7" fallback="AB" />);
    await waitFor(() => expect(container.querySelector("img")).toHaveAttribute("src", "blob:approved-photo"));
    expect(apiImage).toHaveBeenCalledWith("/admin/users/3/avatar?v=7", expect.any(AbortSignal));
    unmount(); expect(revokeUrl).toHaveBeenCalledWith("blob:approved-photo");
  });
  it("retains the fallback when image access fails", async () => {
    vi.mocked(apiImage).mockRejectedValueOnce(new Error("Missing image"));
    const { container } = render(<DetailAvatar source="/admin/organizations/3/logo" fallback="Company" />);
    await waitFor(() => expect(apiImage).toHaveBeenCalled());
    expect(container).toHaveTextContent("Company");
    expect(container.querySelector("img")).toBeNull();
  });
  it("falls back on a broken image and never shows another record's photo", async () => {
    const { container, rerender } = render(<DetailAvatar source="/admin/users/3/avatar" fallback="AB" />);
    await waitFor(() => expect(container.querySelector("img")).not.toBeNull());
    fireEvent.error(container.querySelector("img")!);
    expect(container).toHaveTextContent("AB");
    vi.mocked(apiImage).mockImplementationOnce(() => new Promise(() => undefined));
    rerender(<DetailAvatar source="/admin/users/4/avatar" fallback="CD" />);
    expect(container).toHaveTextContent("CD");
    expect(container.querySelector("img")).toBeNull();
  });
});
