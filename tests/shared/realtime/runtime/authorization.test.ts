import { afterEach, expect, it, vi } from "vitest";
import { channelAuthorizer } from "@/shared/realtime/runtime/authorization";

afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

it("batches fallback channel signatures and retries a bounded 429 using Retry-After", async () => {
  vi.useFakeTimers(); vi.spyOn(Math, "random").mockReturnValue(0.5);
  const authorize = vi.fn().mockRejectedValueOnce({ status: 429, retryAfter: 2 }).mockResolvedValue({
    authorizations: { "private-users.42.notifications": { auth: "signed" }, "private-ads.employer": { auth: "signed" } }, errors: {},
  });
  const handler = channelAuthorizer(authorize, new AbortController().signal);
  const callbacks = [vi.fn(), vi.fn()];
  handler({socketId: "1.2", channelName: "private-users.42.notifications"}, callbacks[0]!);
  handler({socketId: "1.2", channelName: "private-ads.employer"}, callbacks[1]!);
  await vi.advanceTimersByTimeAsync(20);
  expect(authorize).toHaveBeenCalledOnce();
  expect(authorize.mock.calls[0]?.[1]).toEqual(["private-users.42.notifications", "private-ads.employer"]);
  await vi.advanceTimersByTimeAsync(2_200);
  expect(authorize).toHaveBeenCalledTimes(2);
  callbacks.forEach(callback => expect(callback).toHaveBeenCalledWith(null, { auth: "signed" }));
});
