import { act, cleanup, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";
import type { AdminUser } from "@/modules/auth/services/authApi";
import { createAdminRealtimeClient } from "@/shared/realtime/adminRealtime";
import { AdminRealtime } from "@/app/providers/AdminRealtime";
import { useAdminRealtime } from "@/shared/realtime/adminRealtimeContext";

vi.mock("@/shared/realtime/adminRealtime", () => ({ createAdminRealtimeClient: vi.fn() }));
afterEach(() => { cleanup(); vi.clearAllMocks(); vi.useRealTimers(); });
function Status() { return <output data-testid="status">{useAdminRealtime()}</output>; }

it("keeps notification readiness independent and coalesces each live domain after it resubscribes", async () => {
  vi.useFakeTimers();
  let connection!: (status: string) => void;
  const channels = new Map<string, { joined: () => void; handlers: Map<string, (value: unknown) => void> }>();
  const disconnect = vi.fn();
  const echo = {
    private(name: string) {
      const channel = { joined: () => {}, handlers: new Map<string, (value: unknown) => void>() };
      channels.set(name, channel);
      return {
        listen: (event: string, handler: (value: unknown) => void) => channel.handlers.set(event, handler),
        subscribed: (handler: () => void) => { channel.joined = handler; },
        error: vi.fn(),
        stopListening: vi.fn(),
      };
    },
    connector: { onConnectionChange(handler: (status: string) => void) { connection = handler; return vi.fn(); } },
    disconnect,
  };
  vi.mocked(createAdminRealtimeClient).mockReturnValue(echo as unknown as ReturnType<typeof createAdminRealtimeClient>);
  const client = new QueryClient();
  const invalidate = vi.spyOn(client, "invalidateQueries");
  const user = { id: 8, effective_permissions: ["support.view", "billing.view", "reports.export", "ads.manage", "notifications.broadcast"] } as AdminUser;
  const { unmount } = render(<QueryClientProvider client={client}><AdminRealtime user={user}><Status /></AdminRealtime></QueryClientProvider>);
  act(() => connection("connected"));
  expect(invalidate).not.toHaveBeenCalled();
  act(() => channels.get("users.8.notifications")!.joined());
  expect(screen.getByTestId("status")).toHaveTextContent("connected");
  act(() => channels.forEach((channel) => channel.joined()));
  expect(screen.getByTestId("status")).toHaveTextContent("connected");
  await act(async () => { await vi.advanceTimersByTimeAsync(250); });
  expect(invalidate).toHaveBeenCalledWith({ queryKey: ["admin-support-case"], refetchType: "none" });
  expect(invalidate).toHaveBeenCalledWith({ queryKey: ["admin-support-history"], refetchType: "none" });
  expect(invalidate).toHaveBeenCalledWith({ queryKey: ["admin-report-exports"], refetchType: "none" });
  invalidate.mockClear();
  act(() => { connection("disconnected"); connection("connected"); });
  expect(screen.getByTestId("status")).toHaveTextContent("connecting");
  expect(invalidate).not.toHaveBeenCalled();
  act(() => channels.forEach((channel) => channel.joined()));
  await act(async () => { await vi.advanceTimersByTimeAsync(250); });
  expect(invalidate).toHaveBeenCalledWith({ queryKey: ["admin-support-case"], refetchType: "none" });
  invalidate.mockClear();
  act(() => channels.get("admin.support")!.handlers.get(".support.case-changed")!({ case_id: "case-1", organization_id: 4 }));
  await act(async () => { await vi.advanceTimersByTimeAsync(250); });
  expect(invalidate).toHaveBeenCalledWith({ queryKey: ["admin-support-case", "case-1"], refetchType: "none" });
  expect(invalidate).toHaveBeenCalledWith({ queryKey: ["admin-organization-support", "4"], refetchType: "none" });
  unmount();
  expect(disconnect).toHaveBeenCalledOnce();
  expect(vi.mocked(createAdminRealtimeClient).mock.calls[0]![0].aborted).toBe(true);
  client.clear();
});
