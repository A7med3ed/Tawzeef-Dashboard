import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { AdminSponsoredAd } from "@/shared/services/generated/types.gen";
import { adsApi } from "@/modules/ads/services/adsApi";
import { AdsPage } from "@/modules/ads/pages/list/AdsPage";

const campaign: AdminSponsoredAd = {
  id: "campaign-1", revision: 1, placement: "employer_home", advertiser: "Example Partner",
  title_en: "Employer event", title_ar: "فعالية لأصحاب العمل",
  body_en: "Meet the partner team.", body_ar: "تعرّف على فريق الشريك.",
  action_en: "Learn more", action_ar: "اعرف المزيد",
  destination_url: "https://partner.example/event", image_path: null,
  starts_at: "2030-11-25T13:00:00Z", ends_at: "2030-11-25T15:00:00Z",
  status: "draft", display_status: "draft", impressions: 0, clicks: 0,
};
const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
afterEach(() => {
  cleanup();
  client.clear();
  vi.restoreAllMocks();
});

it("refreshes the campaign list when requested", async () => {
  const list = vi.spyOn(adsApi, "list").mockResolvedValue({ data: { items: [] } });
  render(<QueryClientProvider client={client}><AdsPage /></QueryClientProvider>);
  expect(await screen.findByText("No ad campaigns yet.")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Refresh campaigns" }));
  await waitFor(() => expect(list).toHaveBeenCalledTimes(2));
});

it("reviews localized mobile creative and requires a reason before approval", async () => {
  const list = vi.spyOn(adsApi, "list").mockResolvedValue({ data: { items: [campaign] } });
  const scheduled = { ...campaign, revision: 2, status: "approved", display_status: "scheduled" } as const;
  const control = vi.spyOn(adsApi, "control").mockImplementation(async () => {
    list.mockResolvedValue({ data: { items: [scheduled] } });
    return { ad: scheduled };
  });
  render(<QueryClientProvider client={client}><AdsPage /></QueryClientProvider>);

  fireEvent.click(await screen.findByRole("button", { name: "Review" }));
  const review = within(screen.getByRole("region", { name: "Selected campaign" }));
  fireEvent.change(review.getByLabelText("Preview language"), { target: { value: "ar" } });
  fireEvent.click(review.getByRole("button", { name: "Mobile" }));
  expect(review.getByRole("article")).toHaveAttribute("dir", "rtl");
  expect(review.getByRole("article").parentElement).toHaveAttribute("data-size", "mobile");
  expect(review.getByText(campaign.title_ar)).toBeInTheDocument();
  expect(review.queryByRole("link")).not.toBeInTheDocument();

  fireEvent.click(review.getByRole("button", { name: "Approve & schedule" }));
  const dialog = within(screen.getByRole("dialog"));
  const approve = dialog.getByRole("button", { name: "Approve & schedule" });
  expect(approve).toBeDisabled();
  fireEvent.change(dialog.getByRole("textbox", { name: /Reason/ }), { target: { value: "Creative reviewed." } });
  fireEvent.click(approve);
  await waitFor(() => expect(control).toHaveBeenCalledWith(campaign, "approve", "Creative reviewed."));
  expect(await review.findByRole("button", { name: "Pause" })).toBeInTheDocument();
  expect(review.queryByRole("button", { name: "Approve & schedule" })).not.toBeInTheDocument();
});

it("fits the preview to the selected placement and saves that placement", async () => {
  vi.spyOn(adsApi, "list").mockResolvedValue({ data: { items: [campaign] } });
  const save = vi.spyOn(adsApi, "save").mockResolvedValue({
    ad: { ...campaign, placement: "employer_applicants" },
  });
  render(<QueryClientProvider client={client}><AdsPage /></QueryClientProvider>);

  fireEvent.click(await screen.findByRole("button", { name: "Review" }));
  fireEvent.click(screen.getByRole("button", { name: "Edit draft" }));
  const editor = within(screen.getByRole("region", { name: "Campaign draft editor" }));
  const placement = editor.getByLabelText("Audience and placement");
  expect(within(placement).getAllByRole("option")).toHaveLength(8);

  fireEvent.change(placement, { target: { value: "jobseeker_courses" } });
  expect(editor.getByRole("article")).toHaveAttribute("data-layout", "wide");
  expect(placement).toHaveAccessibleDescription("Below the course grid.");

  fireEvent.change(placement, { target: { value: "employer_applicants" } });
  fireEvent.click(editor.getByRole("button", { name: "Mobile" }));
  expect(editor.getByRole("article")).toHaveAttribute("data-layout", "compact");
  fireEvent.click(editor.getByRole("button", { name: "Save draft" }));
  await waitFor(() => expect(save).toHaveBeenCalledWith(
    expect.objectContaining({ placement: "employer_applicants" }), campaign, null, false,
  ));
});
