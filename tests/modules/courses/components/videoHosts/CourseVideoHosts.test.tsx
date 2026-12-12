import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CourseVideoHosts } from "@/modules/courses/components/videoHosts/CourseVideoHosts";
import { coursesApi, type CourseVideoHost } from "@/modules/courses/services/coursesApi";
import { ApiError } from "@/shared/services/client";

const used: CourseVideoHost = { id: 1, name: "Media library", hostname: "media.example.com", mode: "mp4", is_active: true, lesson_count: 3 };
const spare: CourseVideoHost = { id: 2, name: "Spare CDN", hostname: "cdn.example.com", mode: "embed", is_active: false, lesson_count: 0 };

beforeEach(() => {
  vi.spyOn(coursesApi, "videoHosts").mockResolvedValue({ items: [used, spare], currency: "USD" });
  vi.spyOn(coursesApi, "addVideoHost").mockResolvedValue({ host: { ...spare, id: 3 } });
  vi.spyOn(coursesApi, "updateVideoHost").mockResolvedValue({ host: used });
  vi.spyOn(coursesApi, "deleteVideoHost").mockResolvedValue({ message: "Video host deleted." });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

function mount(canUpdate = true, canDelete = true) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  render(<QueryClientProvider client={client}><CourseVideoHosts canUpdate={canUpdate} canDelete={canDelete} /></QueryClientProvider>);
}
const card = async (name: string) => (await screen.findByText(name)).closest("article")!;

describe("video hosts", () => {
  it("shows usage and only allows deleting hosts no lesson uses", async () => {
    mount();
    const usedCard = await card("Media library");
    expect(usedCard).toHaveTextContent("Used by 3 lessons");
    expect(within(usedCard).getByRole("button", { name: "Delete Media library" })).toBeDisabled();
    const spareCard = await card("Spare CDN");
    expect(spareCard).toHaveTextContent("Not used by any lesson");
    fireEvent.click(within(spareCard).getByRole("button", { name: "Delete Spare CDN" }));
    fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(coursesApi.deleteVideoHost).toHaveBeenCalledWith(2));
    expect(await screen.findByText("Video host deleted.")).toBeInTheDocument();
  });

  it("edits every field of an unused host", async () => {
    mount();
    const spareCard = await card("Spare CDN");
    fireEvent.click(within(spareCard).getByRole("button", { name: "Edit Spare CDN" }));
    const form = within(spareCard).getByRole("form", { name: "Edit Spare CDN" });
    fireEvent.change(within(form).getByLabelText(/^Hostname/), { target: { value: "Video.Example.com " } });
    fireEvent.click(within(form).getByLabelText(/Direct MP4 files/));
    fireEvent.click(within(form).getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(coursesApi.updateVideoHost).toHaveBeenCalledWith(2, { name: "Spare CDN", is_active: false, hostname: "video.example.com", mode: "mp4" }));
  });

  it("locks hostname and playback of a host that lessons use but allows renaming", async () => {
    mount();
    const usedCard = await card("Media library");
    fireEvent.click(within(usedCard).getByRole("button", { name: "Edit Media library" }));
    const form = within(usedCard).getByRole("form", { name: "Edit Media library" });
    expect(within(form).getByLabelText(/^Hostname/)).toBeDisabled();
    expect(within(form).getByText(/hostname and playback are locked/)).toBeInTheDocument();
    fireEvent.change(within(form).getByLabelText(/^Display name/), { target: { value: "Academy videos" } });
    fireEvent.click(within(form).getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(coursesApi.updateVideoHost).toHaveBeenCalledWith(1, { name: "Academy videos", is_active: true }));
  });

  it("validates new hosts before sending and shows server conflicts", async () => {
    vi.mocked(coursesApi.updateVideoHost).mockRejectedValueOnce(new ApiError(409, "Lessons play from this host, so its hostname and playback cannot change.", "COURSE_VIDEO_HOST_IN_USE"));
    mount();
    const form = await screen.findByRole("form", { name: "Add video host" });
    fireEvent.change(within(form).getByLabelText(/^Display name/), { target: { value: "YT" } });
    fireEvent.change(within(form).getByLabelText(/^Hostname/), { target: { value: "youtube.com" } });
    fireEvent.click(within(form).getByRole("button", { name: "Add video host" }));
    expect(await within(form).findAllByText(/built in and do not need to be added/)).not.toHaveLength(0);
    fireEvent.change(within(form).getByLabelText(/^Hostname/), { target: { value: "https://video.academy.com" } });
    fireEvent.click(within(form).getByRole("button", { name: "Add video host" }));
    expect(await within(form).findAllByText(/exact public hostname/)).not.toHaveLength(0);
    expect(coursesApi.addVideoHost).not.toHaveBeenCalled();
    fireEvent.change(within(form).getByLabelText(/^Hostname/), { target: { value: "video.academy.com" } });
    fireEvent.click(within(form).getByRole("button", { name: "Add video host" }));
    await waitFor(() => expect(coursesApi.addVideoHost).toHaveBeenCalledWith({ name: "YT", hostname: "video.academy.com", mode: "embed", is_active: true }));
    await waitFor(() => expect(within(form).getByLabelText(/^Hostname/)).toHaveValue(""));
    fireEvent.click(within(await card("Media library")).getByRole("button", { name: /Disable/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent("hostname and playback cannot change");
  });

  it("is read-only without permissions", async () => {
    mount(false, false);
    await card("Media library");
    expect(screen.queryByRole("form", { name: "Add video host" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Edit|Delete|Disable|Enable/ })).not.toBeInTheDocument();
  });
});
