import { ApiError } from "@/shared/services/client";
export function errorMessages(error: unknown) {
  return error instanceof ApiError ? Object.values(error.errors).flat() : [];
}
