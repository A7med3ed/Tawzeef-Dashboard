import { apiClient } from "@/shared/services/client";
import type { SupportCase } from "@/shared/services/generated/types.gen";
import { endpoint } from "../cases/paths";
export const supportMessagesApi = {
  message: (id: string, body: string, visibility: "customer" | "internal") =>
    apiClient<{ case: SupportCase }>(`${endpoint(id)}/messages`, {
      method: "POST",
      body: JSON.stringify({ body, visibility }),
    }),
};
