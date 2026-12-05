import { StrictMode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { applicationsApi, type AdminApplication } from "@/modules/applications/services/applicationsApi";
import { apiImage } from "@/shared/services/client";
import { ApplicationAvatarBatchProvider, ApplicationListAvatar } from "@/modules/applications/components/avatars/ApplicationAvatarBatch";

vi.mock("@/modules/applications/services/applicationsApi", async (original) => ({
  ...await original<typeof import("@/modules/applications/services/applicationsApi")>(), applicationsApi: { avatars: vi.fn() },
}));
vi.mock("@/shared/services/client", () => ({ apiClient: vi.fn(), apiEnvelope: vi.fn(), apiImage: vi.fn() }));
const application = {
  id: "application-1", applicant_id: 1,
  applicant: { id: 1, first_name: "Alex", last_name: "Brown", avatar_file_id: 7 },
} as AdminApplication;
const result = { avatars: [{ application_id: application.id, mime_type: "image/png" as const, content_base64: btoa("photo") }], deferred_application_ids: [] };
const createUrl = vi.fn();
const revokeUrl = vi.fn();
let client: QueryClient;
beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  let serial = 0;
  createUrl.mockImplementation(() => `blob:avatar-${++serial}`);
  Object.defineProperty(URL, "createObjectURL", { configurable: true, value: createUrl });
  Object.defineProperty(URL, "revokeObjectURL", { configurable: true, value: revokeUrl });
  vi.mocked(applicationsApi.avatars).mockResolvedValue(result);
});
afterEach(() => { cleanup(); client.clear(); vi.clearAllMocks(); vi.unstubAllGlobals(); });
function view(key = "page-1") {
  return <StrictMode><QueryClientProvider client={client}>
    <ApplicationAvatarBatchProvider key={key}>
      <ApplicationListAvatar application={application} />
      <ApplicationListAvatar application={{ ...application, id: "application-2", applicant: { ...application.applicant!, avatar_file_id: null } }} />
    </ApplicationAvatarBatchProvider>
  </QueryClientProvider></StrictMode>;
}

it("batches only rows with images, survives Strict Mode and reuses cached blobs after refresh", async () => {
  const { container, rerender, unmount } = render(view());
  await waitFor(() => expect(container.querySelectorAll("img")).toHaveLength(1));
  expect(applicationsApi.avatars).toHaveBeenCalledExactlyOnceWith([application.id], expect.any(AbortSignal));
  expect(createUrl).toHaveBeenCalledTimes(1);
  rerender(view("page-2"));
  await waitFor(() => expect(container.querySelector("img")).toHaveAttribute("src", createUrl.mock.results.at(-1)!.value));
  expect(applicationsApi.avatars).toHaveBeenCalledTimes(1);
  fireEvent.error(container.querySelector("img")!);
  expect(container.querySelector("img")).toBeNull();
  expect(container).toHaveTextContent("AB");
  unmount();
  expect(new Set(revokeUrl.mock.calls.map(([url]) => url))).toEqual(new Set(createUrl.mock.results.map(({ value }) => value)));
});

it("aborts an in-flight batch on unmount and ignores a late result", async () => {
  let resolve!: (value: typeof result) => void;
  vi.mocked(applicationsApi.avatars).mockImplementation(() => new Promise((done) => { resolve = done; }));
  const { unmount } = render(view());
  await waitFor(() => expect(applicationsApi.avatars).toHaveBeenCalledTimes(1));
  const signal = vi.mocked(applicationsApi.avatars).mock.calls[0]![1]!;
  unmount();
  expect(signal.aborted).toBe(true);
  await act(async () => resolve(result));
  expect(createUrl).not.toHaveBeenCalled();
});

it("retains protected single-image delivery for deferred avatars", async () => {
  vi.mocked(applicationsApi.avatars).mockResolvedValue({ avatars: [], deferred_application_ids: [application.id] });
  vi.mocked(apiImage).mockResolvedValue(new Blob(["oversized photo"], { type: "image/png" }));
  const { container } = render(view());
  await waitFor(() => expect(container.querySelector("img")).not.toBeNull());
  expect(apiImage).toHaveBeenCalledWith("/admin/applications/application-1/avatar?v=7", expect.any(AbortSignal));
});

it("waits for rows to approach the viewport before requesting a batch", async () => {
  let intersect!: IntersectionObserverCallback;
  vi.stubGlobal("IntersectionObserver", class {
    constructor(callback: IntersectionObserverCallback) { intersect = callback; }
    observe() {}
    disconnect() {}
  });
  const { container } = render(view());
  expect(applicationsApi.avatars).not.toHaveBeenCalled();
  await act(async () => intersect([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver));
  await waitFor(() => expect(container.querySelector("img")).not.toBeNull());
  expect(applicationsApi.avatars).toHaveBeenCalledTimes(1);
});
