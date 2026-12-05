import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SessionContext } from "@/modules/auth/context/sessionContext";
import { coursesApi, type AdminCourse } from "@/modules/courses/services/coursesApi";
import { CourseCreatePage } from "@/modules/courses/pages/editor/CourseCreatePage";

const course: AdminCourse = { id: "course-1", title: "Design foundations", slug: "design-foundations", description: "Learn design", category: { id: 7, name: "Design", slug: "design" }, status: "draft", total_duration_seconds: 0, thumbnail_url: null, published_at: null, created_at: null, updated_at: null, sections: [] };

beforeEach(() => {
  vi.spyOn(coursesApi, "videoHosts").mockResolvedValue({ items: [], currency: "USD" });
  vi.spyOn(coursesApi, "categories").mockResolvedValue({ items: [{ id: 7, name: "Design", slug: "design", parent_id: null, is_active: true, children: [] }] });
  vi.spyOn(coursesApi, "create").mockResolvedValue({ course });
  vi.spyOn(coursesApi, "thumbnail").mockResolvedValue({ course });
  vi.spyOn(coursesApi, "addSection").mockResolvedValue({ course: { ...course, sections: [{ id: "section-1", title: "Getting started", position: 1, lessons: [] }] } });
  vi.spyOn(coursesApi, "addLesson").mockResolvedValue({ course });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

function mount(can = () => true) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  render(<QueryClientProvider client={client}><SessionContext.Provider value={{ user: null, loading: false, error: null, can, login: vi.fn(), logout: vi.fn(), refresh: vi.fn() }}><MemoryRouter initialEntries={["/admin/courses/new"]}><Routes><Route path="/admin/courses/new" element={<CourseCreatePage />} /><Route path="/admin/courses/:id" element={<h1>Saved course editor</h1>} /></Routes></MemoryRouter></SessionContext.Provider></QueryClientProvider>);
}

async function details() {
  const form = await screen.findByRole("form", { name: "Course details" });
  fireEvent.change(screen.getByRole("combobox"), { target: { value: "7" } });
  fireEvent.change(screen.getByLabelText(/^Title/), { target: { value: "Design foundations" } });
  fireEvent.change(screen.getByLabelText(/^Description/), { target: { value: "Learn design" } });
  fireEvent.submit(form);
  await waitFor(() => expect(screen.queryByRole("form", { name: "Course details" })).not.toBeInTheDocument());
}
async function lessonStep() {
  await details();
  fireEvent.submit(await screen.findByRole("form", { name: "Course thumbnail" }));
  await screen.findByRole("form", { name: "First section" });
  fireEvent.change(screen.getByLabelText(/^Section title/), { target: { value: "Getting started" } });
  fireEvent.submit(screen.getByRole("form", { name: "First section" }));
  await screen.findByRole("form", { name: "First lesson" });
  fireEvent.change(screen.getByLabelText(/^Lesson title/), { target: { value: "Welcome" } });
  fireEvent.change(screen.getByLabelText(/^Duration/), { target: { value: "600" } });
  fireEvent.change(screen.getByLabelText(/^Video URL/), { target: { value: "https://www.youtube.com/watch?v=abc123" } });
}
async function review() {
  await lessonStep();
  fireEvent.submit(screen.getByRole("form", { name: "First lesson" }));
  return screen.findByRole("form", { name: "Review and create" });
}

describe("separate course creation wizard", () => {
  it("adds each section with its own lesson, then edits and removes pairs before creation", async () => {
    vi.mocked(coursesApi.addSection).mockImplementation(async (_id, title) => ({ course: { ...course, sections: [{ id: title === "Getting started" ? "section-1" : "section-2", title, position: 1, lessons: [] }] } }));
    mount(); await review();
    fireEvent.click(screen.getByRole("button", { name: "Add another section and lesson" }));
    await screen.findByRole("heading", { name: "Section 2" });
    fireEvent.change(screen.getByLabelText(/^Section title/), { target: { value: "Practice" } });
    fireEvent.submit(screen.getByRole("form", { name: "Section 2" }));
    await screen.findByRole("heading", { name: "Lesson for section 2" });
    fireEvent.change(screen.getByLabelText(/^Lesson title/), { target: { value: "Exercise video" } });
    fireEvent.change(screen.getByLabelText(/^Duration/), { target: { value: "900" } });
    fireEvent.change(screen.getByLabelText(/^Video URL/), { target: { value: "https://youtu.be/xyz" } });
    fireEvent.submit(screen.getByRole("form", { name: "Lesson for section 2" }));
    await screen.findByRole("button", { name: "Edit section 2" });
    fireEvent.click(screen.getByRole("button", { name: "Edit section 2" }));
    fireEvent.change(screen.getByLabelText(/^Section title/), { target: { value: "Exercises" } });
    fireEvent.submit(screen.getByRole("form", { name: "Section 2" }));
    await screen.findByRole("heading", { name: "Lesson for section 2" });
    expect(screen.getByLabelText(/^Lesson title/)).toHaveValue("Exercise video");
    fireEvent.submit(screen.getByRole("form", { name: "Lesson for section 2" }));
    await screen.findByRole("button", { name: "Add another section and lesson" });
    fireEvent.click(screen.getByRole("button", { name: "Add another section and lesson" }));
    fireEvent.change(screen.getByLabelText(/^Section title/), { target: { value: "Remove me" } });
    fireEvent.submit(screen.getByRole("form", { name: "Section 3" }));
    await screen.findByRole("heading", { name: "Lesson for section 3" });
    fireEvent.change(screen.getByLabelText(/^Lesson title/), { target: { value: "Temporary lesson" } });
    fireEvent.change(screen.getByLabelText(/^Duration/), { target: { value: "300" } });
    fireEvent.change(screen.getByLabelText(/^Video URL/), { target: { value: "https://youtu.be/remove" } });
    fireEvent.submit(screen.getByRole("form", { name: "Lesson for section 3" }));
    await screen.findByRole("button", { name: "Remove section 3" });
    fireEvent.click(screen.getByRole("button", { name: "Remove section 3" }));
    fireEvent.submit(await screen.findByRole("form", { name: "Review and create" }));
    await screen.findByRole("heading", { name: "Saved course editor" });
    expect(coursesApi.addSection).toHaveBeenCalledTimes(2);
    expect(coursesApi.addSection).toHaveBeenNthCalledWith(2, "course-1", "Exercises");
    expect(coursesApi.addLesson).toHaveBeenNthCalledWith(1, "course-1", "section-1", expect.objectContaining({ title: "Welcome" }));
    expect(coursesApi.addLesson).toHaveBeenNthCalledWith(2, "course-1", "section-2", expect.objectContaining({ title: "Exercise video" }));
  });
  it("validates each new pair and retries a later lesson without recreating earlier pairs", async () => {
    vi.mocked(coursesApi.addSection).mockImplementation(async (_id, title) => ({ course: { ...course, sections: [{ id: title === "Getting started" ? "section-1" : "section-2", title, position: 1, lessons: [] }] } }));
    vi.mocked(coursesApi.addLesson).mockResolvedValueOnce({ course }).mockRejectedValueOnce(new Error("Second lesson is temporarily unavailable"));
    mount(); await review();
    fireEvent.click(screen.getByRole("button", { name: "Add another section and lesson" }));
    await screen.findByRole("form", { name: "Section 2" });
    fireEvent.submit(screen.getByRole("form", { name: "Section 2" }));
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Section title is required"));
    fireEvent.change(screen.getByLabelText(/^Section title/), { target: { value: "Exercises" } });
    fireEvent.submit(screen.getByRole("form", { name: "Section 2" }));
    await screen.findByRole("form", { name: "Lesson for section 2" });
    fireEvent.submit(screen.getByRole("form", { name: "Lesson for section 2" }));
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Lesson title is required"));
    fireEvent.change(screen.getByLabelText(/^Lesson title/), { target: { value: "The workshop" } });
    fireEvent.change(screen.getByLabelText(/^Duration/), { target: { value: "900" } });
    fireEvent.change(screen.getByLabelText(/^Video URL/), { target: { value: "https://youtu.be/workshop" } });
    fireEvent.submit(screen.getByRole("form", { name: "Lesson for section 2" }));
    fireEvent.submit(await screen.findByRole("form", { name: "Review and create" }));
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Second lesson is temporarily unavailable"));
    expect(coursesApi.create).toHaveBeenCalledTimes(1);
    expect(coursesApi.addSection).toHaveBeenCalledTimes(2);
    expect(coursesApi.addLesson).toHaveBeenCalledTimes(2);
    fireEvent.click(screen.getByRole("button", { name: "Retry remaining steps" }));
    await screen.findByRole("heading", { name: "Saved course editor" });
    expect(coursesApi.create).toHaveBeenCalledTimes(1);
    expect(coursesApi.addSection).toHaveBeenCalledTimes(2);
    expect(coursesApi.addLesson).toHaveBeenNthCalledWith(3, "course-1", "section-2", expect.objectContaining({ title: "The workshop" }));
  });
  it("uses red required markers and rejects blank details before advancing", async () => {
    mount();
    const form = await screen.findByRole("form", { name: "Course details" });
    expect(form.querySelectorAll(".required-mark")).toHaveLength(3);
    expect(form).not.toHaveTextContent("Required");
    fireEvent.submit(form);
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Title is required"));
    expect(coursesApi.create).not.toHaveBeenCalled();
  });

  it("retains form data when going back and writes nothing before review", async () => {
    mount(); await details();
    fireEvent.click(screen.getByRole("button", { name: "Previous" }));
    expect(screen.getByLabelText(/^Title/)).toHaveValue("Design foundations");
    expect(screen.getByLabelText(/^Description/)).toHaveValue("Learn design");
    expect(coursesApi.create).not.toHaveBeenCalled();
  });
  it("creates details, a section and a complete draft lesson in order", async () => {
    mount(); const form = await review();
    expect(coursesApi.create).not.toHaveBeenCalled();
    fireEvent.submit(form);
    await screen.findByRole("heading", { name: "Saved course editor" });
    expect(coursesApi.create).toHaveBeenCalledWith({ category_id: 7, title: "Design foundations", description: "Learn design" });
    expect(coursesApi.addSection).toHaveBeenCalledWith("course-1", "Getting started");
    expect(coursesApi.addLesson).toHaveBeenCalledWith("course-1", "section-1", { title: "Welcome", description: null, video_url: "https://www.youtube.com/watch?v=abc123", duration_seconds: 600, rights_basis: "owned", rights_reference: null });
    expect(coursesApi.thumbnail).not.toHaveBeenCalled();
    expect(vi.mocked(coursesApi.create).mock.invocationCallOrder[0]).toBeLessThan(vi.mocked(coursesApi.addSection).mock.invocationCallOrder[0]!);
  });
  it("requires a reference for licensed video rights", async () => {
    mount(); await lessonStep();
    fireEvent.change(screen.getByLabelText(/^Rights basis/), { target: { value: "licensed" } });
    fireEvent.submit(screen.getByRole("form", { name: "First lesson" }));
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("required video rights reference"));
    expect(coursesApi.create).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText(/^Rights reference/), { target: { value: "License #27" } });
    fireEvent.submit(screen.getByRole("form", { name: "First lesson" }));
    expect(await screen.findByRole("form", { name: "Review and create" })).toHaveTextContent("License #27");
  });
  it("rejects unsupported video sources and fractional durations", async () => {
    mount(); await lessonStep();
    fireEvent.change(screen.getByLabelText(/^Duration/), { target: { value: "1.5" } });
    fireEvent.submit(screen.getByRole("form", { name: "First lesson" }));
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("whole-number duration"));
    fireEvent.change(screen.getByLabelText(/^Duration/), { target: { value: "600" } });
    fireEvent.change(screen.getByLabelText(/^Video URL/), { target: { value: "https://example.com/video" } });
    fireEvent.submit(screen.getByRole("form", { name: "First lesson" }));
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("HTTPS YouTube or Vimeo"));
  });
  it("retries a failed lesson without duplicating the saved draft or section", async () => {
    vi.mocked(coursesApi.addLesson).mockRejectedValueOnce(new Error("Video is temporarily unavailable"));
    mount(); fireEvent.submit(await review());
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Video is temporarily unavailable"));
    expect(screen.getByRole("link", { name: "Open saved draft" })).toHaveAttribute("href", "/admin/courses/course-1");
    expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Retry remaining steps" }));
    await screen.findByRole("heading", { name: "Saved course editor" });
    expect(coursesApi.create).toHaveBeenCalledTimes(1);
    expect(coursesApi.addSection).toHaveBeenCalledTimes(1);
    expect(coursesApi.addLesson).toHaveBeenCalledTimes(2);
  });
  it("does not duplicate an acknowledged section when its response identifier is missing", async () => {
    vi.mocked(coursesApi.addSection).mockResolvedValueOnce({ course: { ...course, sections: [] } });
    mount(); fireEvent.submit(await review());
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("identifier was missing"));
    expect(screen.getByRole("button", { name: "Retry remaining steps" })).toBeDisabled();
    expect(screen.getByRole("link", { name: "Open saved draft" })).toHaveAttribute("href", "/admin/courses/course-1");
    fireEvent.submit(screen.getByRole("form", { name: "Review and create" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Retry remaining steps" })).toBeDisabled());
    expect(coursesApi.create).toHaveBeenCalledTimes(1);
    expect(coursesApi.addSection).toHaveBeenCalledTimes(1);
    expect(coursesApi.addLesson).not.toHaveBeenCalled();
  });
  it("rejects unsupported artwork and allows clearing it to skip", async () => {
    mount(); await details();
    fireEvent.change(screen.getByLabelText("Course thumbnail", { selector: "input" }), { target: { files: [new File(["svg"], "logo.svg", { type: "image/svg+xml" })] } });
    expect(screen.getByRole("alert")).toHaveTextContent("JPG, PNG or WebP");
    expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Clear selection" }));
    fireEvent.submit(screen.getByRole("form", { name: "Course thumbnail" }));
    expect(await screen.findByRole("form", { name: "First section" })).toBeInTheDocument();
  });
  it("does not attempt update-protected forms for a create-only administrator", async () => {
    mount((permission?: string) => permission !== "courses.update");
    await details();
    fireEvent.submit(await screen.findByRole("form", { name: "Review and create" }));
    await screen.findByRole("heading", { name: "Saved course editor" });
    expect(coursesApi.addSection).not.toHaveBeenCalled();
    expect(coursesApi.addLesson).not.toHaveBeenCalled();
  });
});
