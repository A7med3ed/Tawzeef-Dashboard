import type {
  SponsoredAdControl,
  SponsoredAdMutation,
} from "@/shared/services/generated/types.gen";
export type AdFields = Omit<SponsoredAdMutation, "image" | "remove_image">;

export type AdAction = SponsoredAdControl["action"];
