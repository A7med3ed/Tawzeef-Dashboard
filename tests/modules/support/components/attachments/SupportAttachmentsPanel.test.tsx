import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { supportApi, type SupportAttachment } from "@/modules/support/services/supportApi";
import { SupportAttachmentsPanel } from "@/modules/support/components/attachments/SupportAttachmentsPanel";

vi.mock("@/modules/support/services/supportApi", () => ({ supportApi: { download: vi.fn(), attach: vi.fn() } }));
const clean: SupportAttachment = { public_id: "clean-file", original_name: "evidence.pdf", status: "clean" };
const clients: QueryClient[] = [];
beforeEach(() => {
  vi.stubGlobal("URL", class extends URL { static createObjectURL = vi.fn(() => "blob:attachment-test"); static revokeObjectURL = vi.fn(); });
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => undefined);
});
afterEach(() => { cleanup(); clients.forEach((client) => client.clear()); clients.length = 0; vi.resetAllMocks(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });
function mount(canUpload = true, closed = false, attachments: SupportAttachment[] = [clean]) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } }); clients.push(client);
  const uploaded = vi.fn().mockResolvedValue(undefined);
  render(<QueryClientProvider client={client}><SupportAttachmentsPanel caseId="case-a" attachments={attachments} canUpload={canUpload} closed={closed} onUploaded={uploaded} /></QueryClientProvider>);
  return uploaded;
}

it("exposes downloads only for clean files and keeps mutation controls hidden from viewers", async () => {
  vi.mocked(supportApi.download).mockResolvedValue(new Blob(["pdf"], { type: "application/pdf" }));
  mount(false, false, [clean, { ...clean, public_id: "pending-file", original_name: "pending.pdf", status: "pending" }, { ...clean, public_id: "rejected-file", original_name: "rejected.pdf", status: "rejected" }]);
  expect(screen.getAllByRole("button", { name: /Download/ })).toHaveLength(1);
  expect(screen.getByText("Awaiting inspection")).toBeInTheDocument();
  expect(screen.queryByLabelText("Attachment file")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Download evidence.pdf" }));
  await waitFor(() => expect(supportApi.download).toHaveBeenCalledWith("case-a", "clean-file"));
  await waitFor(() => expect(URL.createObjectURL).toHaveBeenCalledTimes(1));
});

it("reports a download error and permits a safe retry", async () => {
  vi.mocked(supportApi.download).mockRejectedValueOnce(new Error("Inspection not complete"));
  mount(false);
  fireEvent.click(screen.getByRole("button", { name: "Download evidence.pdf" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Inspection not complete");
  vi.mocked(supportApi.download).mockResolvedValue(new Blob(["pdf"], { type: "application/pdf" }));
  fireEvent.click(screen.getByRole("button", { name: "Download evidence.pdf" }));
  await waitFor(() => expect(supportApi.download).toHaveBeenCalledTimes(2));
});

it("blocks duplicate uploads, clears success, and refreshes attachment history", async () => {
  let finish!: (value: { attachment: SupportAttachment }) => void;
  vi.mocked(supportApi.attach).mockImplementation(() => new Promise((resolve) => { finish = resolve; }));
  const uploaded = mount();
  const file = new File(["pdf"], "evidence.pdf", { type: "application/pdf" });
  fireEvent.change(screen.getByLabelText("Attachment file"), { target: { files: [file] } });
  const upload = screen.getByRole("button", { name: "Upload attachment" }); fireEvent.click(upload); fireEvent.click(upload);
  await waitFor(() => expect(supportApi.attach).toHaveBeenCalledTimes(1));
  expect(supportApi.attach).toHaveBeenCalledWith("case-a", file);
  expect(screen.getByRole("button", { name: "Uploading…" })).toBeDisabled();
  await act(async () => finish({ attachment: clean }));
  await waitFor(() => expect(uploaded).toHaveBeenCalledTimes(1));
  expect(screen.getByRole("button", { name: "Upload attachment" })).toBeDisabled();
});

it("rejects invalid client file types and keeps closed cases read-only", () => {
  mount(true);
  fireEvent.change(screen.getByLabelText("Attachment file"), { target: { files: [new File(["script"], "script.js", { type: "text/javascript" })] } });
  expect(screen.getByRole("alert")).toHaveTextContent("up to 5 MB");
  expect(screen.getByRole("button", { name: "Upload attachment" })).toBeDisabled();
  expect(supportApi.attach).not.toHaveBeenCalled();
  cleanup();
  mount(true, true);
  expect(screen.queryByLabelText("Attachment file")).not.toBeInTheDocument();
  expect(screen.getByText("Reopen the case before uploading attachments.")).toBeInTheDocument();
});
