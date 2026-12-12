import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SessionContext } from "@/modules/auth/context/sessionContext";
import { CourseDetailPage } from "@/modules/courses/pages/detail/CourseDetailPage";
import { coursesApi, type AdminCourse, type CourseLesson } from "@/modules/courses/services/coursesApi";

const lesson = (id: string, title: string, status: string, position: number): CourseLesson => ({ id, title, description: null, position, duration_seconds: 605, status, video: { provider: "youtube", video_id: "abc", embed_url: "https://www.youtube-nocookie.com/embed/abc", sdk_url: null }, normalized_video_url: "https://www.youtube.com/watch?v=abc", rights_basis: "owned", rights_reference: null });
const course: AdminCourse = {
  id: "course-1", title: "Design foundations", slug: "design", description: "Learn design", category: { id: 7, name: "Design", slug: "design" }, category_id: 7, status: "draft", total_duration_seconds: 1210, price_amount: 0, price_currency: "USD", thumbnail_url: null, published_at: null, created_at: null, updated_at: "2026-12-01T00:00:00Z",
  sections: [{ id: "section-1", title: "Getting started", position: 1, lessons: [lesson("lesson-1", "Welcome", "published", 1), lesson("lesson-2", "Tools", "draft", 2)] }],
  enrollment_summary: { total: 0, in_progress: 0, completed: 0, completion_rate: 0, average_progress: 0 },
};

beforeEach(() => {
  vi.spyOn(coursesApi, "detail").mockResolvedValue({ course });
  vi.spyOn(coursesApi, "categories").mockResolvedValue({ items: [{ id: 7, name: "Design", slug: "design", parent_id: null, is_active: true, children: [] }] });
  vi.spyOn(coursesApi, "videoHosts").mockResolvedValue({ items: [], currency: "USD" });
  vi.spyOn(coursesApi, "lessonStatus").mockResolvedValue({ course });
  vi.spyOn(coursesApi, "updateLesson").mockResolvedValue({ course });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

function mount() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  render(<QueryClientProvider client={client}><SessionContext.Provider value={{ user: null, loading: false, error: null, can: () => true, login: vi.fn(), logout: vi.fn(), refresh: vi.fn() }}><MemoryRouter initialEntries={["/admin/courses/course-1"]}><Routes><Route path="/admin/courses/:courseId" element={<CourseDetailPage />} /></Routes></MemoryRouter></SessionContext.Provider></QueryClientProvider>);
}

describe("course editor", () => {
  it("shows readable lesson details and locks published lessons", async () => {
    mount();
    expect(await screen.findByText("Welcome")).toBeInTheDocument();
    expect(screen.getAllByText(/YouTube · 10 min 5 s/)).toHaveLength(2);
    expect(screen.getByText("1 / 2 published")).toBeInTheDocument();
    fireEvent.click(within(screen.getByText("Welcome").closest("article")!).getByRole("button", { name: "Edit" }));
    expect(screen.getByText("This lesson is published. Archive it to change its content.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Save lesson" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Delete Getting started" })).toBeDisabled();
  });

  it("publishes all draft lessons in one action", async () => {
    mount();
    fireEvent.click(await screen.findByRole("button", { name: "Publish 1 draft lesson" }));
    await waitFor(() => expect(coursesApi.lessonStatus).toHaveBeenCalledWith("course-1", "section-1", "lesson-2", "publish"));
    expect(coursesApi.lessonStatus).toHaveBeenCalledTimes(1);
    expect(await screen.findByText("Draft lessons published.")).toBeInTheDocument();
  });

  it("saves edited draft lesson content with the duration in seconds", async () => {
    mount();
    await screen.findByText("Tools");
    const card = screen.getByText("Tools").closest("article")!;
    fireEvent.click(within(card).getByRole("button", { name: "Edit" }));
    fireEvent.change(within(card).getByLabelText("Duration minutes"), { target: { value: "2" } });
    fireEvent.click(within(card).getByRole("button", { name: "Save lesson" }));
    await waitFor(() => expect(coursesApi.updateLesson).toHaveBeenCalledWith("course-1", "section-1", "lesson-2", expect.objectContaining({ duration_seconds: 125, video_url: "https://www.youtube.com/watch?v=abc" })));
  });
});
