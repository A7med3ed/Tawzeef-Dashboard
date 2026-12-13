import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SessionContext } from "@/modules/auth/context/sessionContext";
import { coursesApi, type AdminCourse, type CourseSection } from "@/modules/courses/services/coursesApi";
import { CourseCreatePage } from "@/modules/courses/pages/editor/CourseCreatePage";

const course: AdminCourse = { id: "course-1", title: "Design foundations", slug: "design-foundations", description: "Learn design", category: { id: 7, name: "Design", slug: "design" }, status: "draft", total_duration_seconds: 0, thumbnail_url: null, published_at: null, created_at: null, updated_at: null, sections: [] };
const sections: CourseSection[] = [];

beforeEach(() => {
  sections.length = 0;
  vi.spyOn(coursesApi, "videoHosts").mockResolvedValue({ items: [], currency: "USD" });
  vi.spyOn(coursesApi, "categories").mockResolvedValue({ items: [{ id: 7, name: "Design", slug: "design", parent_id: null, is_active: true, children: [] }] });
  vi.spyOn(coursesApi, "create").mockResolvedValue({ course });
  vi.spyOn(coursesApi, "thumbnail").mockResolvedValue({ course });
  vi.spyOn(coursesApi, "addSection").mockImplementation(async (_id, title) => {
    sections.push({ id: `section-${sections.length + 1}`, title, position: sections.length + 1, lessons: [] });
    return { course: { ...course, sections: structuredClone(sections) } };
  });
  vi.spyOn(coursesApi, "addLesson").mockImplementation(async (_id, sectionId, payload) => {
    const section = sections.find((item) => item.id === sectionId)!;
    section.lessons.push({ id: `lesson-${sectionId}-${section.lessons.length + 1}`, title: payload.title, description: payload.description, position: section.lessons.length + 1, duration_seconds: payload.duration_seconds, status: "draft", video: { provider: "youtube", video_id: "x", embed_url: payload.video_url, sdk_url: null }, rights_basis: payload.rights_basis, rights_reference: payload.rights_reference });
    return { course: { ...course, sections: structuredClone(sections) } };
  });
  vi.spyOn(coursesApi, "lessonStatus").mockResolvedValue({ course });
  vi.spyOn(coursesApi, "publish").mockResolvedValue({ course: { ...course, status: "published" } });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

function mount(can: (permission?: string) => boolean = () => true) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  render(<QueryClientProvider client={client}><SessionContext.Provider value={{ user: null, loading: false, error: null, can, login: vi.fn(), logout: vi.fn(), refresh: vi.fn() }}><MemoryRouter initialEntries={["/admin/courses/new"]}><Routes><Route path="/admin/courses/new" element={<CourseCreatePage />} /><Route path="/admin/courses/:id" element={<h1>Saved course editor</h1>} /></Routes></MemoryRouter></SessionContext.Provider></QueryClientProvider>);
}

async function details() {
  const form = await screen.findByRole("form", { name: "Course details" });
  fireEvent.change(within(form).getByRole("combobox", { name: /categor/i }), { target: { value: "7" } });
  fireEvent.change(screen.getByLabelText(/^Title/), { target: { value: "Design foundations" } });
  fireEvent.change(screen.getByLabelText(/^Summary/), { target: { value: "Learn design" } });
  fireEvent.submit(form);
  return screen.findByRole("form", { name: "Curriculum" });
}

function addSection(title: string) {
  fireEvent.change(screen.getByLabelText("New section title"), { target: { value: title } });
  fireEvent.click(screen.getByRole("button", { name: "Add section" }));
}

async function fillLesson(group: HTMLElement, lesson: { title: string; minutes: string; url: string }) {
  fireEvent.change(within(group).getByLabelText(/^Lesson title/), { target: { value: lesson.title } });
  fireEvent.change(within(group).getByLabelText(/^Video link/), { target: { value: lesson.url } });
  fireEvent.change(within(group).getByLabelText("Duration minutes"), { target: { value: lesson.minutes } });
}

async function addLesson(sectionNumber: number, lesson: { title: string; minutes: string; url: string }) {
  if (!screen.queryByRole("group", { name: `New lesson in section ${sectionNumber}` })) fireEvent.click(screen.getByRole("button", { name: `Add lesson to section ${sectionNumber}` }));
  const group = await screen.findByRole("group", { name: `New lesson in section ${sectionNumber}` });
  await fillLesson(group, lesson);
  fireEvent.click(within(group).getByRole("button", { name: "Add lesson" }));
  await waitFor(() => expect(screen.queryByRole("group", { name: `New lesson in section ${sectionNumber}` })).not.toBeInTheDocument());
}

async function buildTwoSections() {
  await details();
  addSection("Getting started");
  await addLesson(1, { title: "Welcome", minutes: "10", url: "https://www.youtube.com/watch?v=abc123" });
  await addLesson(1, { title: "Tools", minutes: "5", url: "https://youtu.be/tools" });
  addSection("Practice");
  await addLesson(2, { title: "Exercise", minutes: "15", url: "https://vimeo.com/123" });
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  return screen.findByRole("form", { name: "Review and create" });
}

describe("course creation", () => {
  it("builds several sections with several lessons each and saves them in order", async () => {
    mount();
    const review = await buildTwoSections();
    expect(review).toHaveTextContent("Welcome");
    expect(review).toHaveTextContent("3 lessons");
    fireEvent.submit(review);
    await screen.findByRole("heading", { name: "Saved course editor" });
    expect(coursesApi.create).toHaveBeenCalledWith({ category_id: 7, title: "Design foundations", description: "Learn design" });
    expect(coursesApi.addSection).toHaveBeenNthCalledWith(1, "course-1", "Getting started");
    expect(coursesApi.addSection).toHaveBeenNthCalledWith(2, "course-1", "Practice");
    expect(coursesApi.addLesson).toHaveBeenNthCalledWith(1, "course-1", "section-1", { title: "Welcome", description: null, video_url: "https://www.youtube.com/watch?v=abc123", duration_seconds: 600, rights_basis: "owned", rights_reference: null });
    expect(coursesApi.addLesson).toHaveBeenNthCalledWith(2, "course-1", "section-1", expect.objectContaining({ title: "Tools", duration_seconds: 300 }));
    expect(coursesApi.addLesson).toHaveBeenNthCalledWith(3, "course-1", "section-2", expect.objectContaining({ title: "Exercise", duration_seconds: 900 }));
    expect(coursesApi.lessonStatus).not.toHaveBeenCalled();
    expect(coursesApi.publish).not.toHaveBeenCalled();
  });

  it("publishes every lesson and then the course when asked", async () => {
    mount();
    const review = await buildTwoSections();
    fireEvent.click(screen.getByLabelText(/Publish when created/));
    fireEvent.submit(review);
    await screen.findByRole("heading", { name: "Saved course editor" });
    expect(coursesApi.lessonStatus).toHaveBeenCalledTimes(3);
    expect(coursesApi.lessonStatus).toHaveBeenNthCalledWith(3, "course-1", "section-2", "lesson-section-2-1", "publish");
    expect(vi.mocked(coursesApi.publish).mock.invocationCallOrder[0]).toBeGreaterThan(vi.mocked(coursesApi.lessonStatus).mock.invocationCallOrder[2]!);
  });

  it("blocks review until every section has a title and a lesson", async () => {
    mount(); await details();
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(await screen.findByText("Add at least one section.")).toBeInTheDocument();
    addSection("Empty section");
    fireEvent.click(within(await screen.findByRole("group", { name: "New lesson in section 1" })).getByRole("button", { name: "Cancel" }));
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(await screen.findByText("Section 1 needs at least one lesson.")).toBeInTheDocument();
    expect(coursesApi.create).not.toHaveBeenCalled();
  });

  it("validates lesson input before adding it", async () => {
    mount(); await details();
    addSection("Getting started");
    const group = await screen.findByRole("group", { name: "New lesson in section 1" });
    fireEvent.click(within(group).getByRole("button", { name: "Add lesson" }));
    expect(await within(group).findByText(/Lesson title is required/)).toBeInTheDocument();
    await fillLesson(group, { title: "Welcome", minutes: "10", url: "https://example.com/video" });
    expect(within(group).getByText("This link is not from an approved video source.")).toBeInTheDocument();
    fireEvent.click(within(group).getByRole("button", { name: "Add lesson" }));
    expect(await within(group).findByText(/HTTPS YouTube or Vimeo/)).toBeInTheDocument();
    fireEvent.change(within(group).getByLabelText(/^Video link/), { target: { value: "https://youtu.be/abc" } });
    expect(within(group).getByText("Plays with YouTube")).toBeInTheDocument();
    fireEvent.change(within(group).getByRole("combobox", { name: /Video rights/ }), { target: { value: "licensed" } });
    fireEvent.click(within(group).getByRole("button", { name: "Add lesson" }));
    expect(await within(group).findByText(/required video rights reference/)).toBeInTheDocument();
    fireEvent.change(within(group).getByLabelText(/^License or attribution/), { target: { value: "License #27" } });
    fireEvent.click(within(group).getByRole("button", { name: "Add lesson" }));
    await waitFor(() => expect(screen.queryByRole("group", { name: "New lesson in section 1" })).not.toBeInTheDocument());
    expect(screen.getByText("Welcome")).toBeInTheDocument();
    expect(screen.getAllByText(/10 min/).length).toBeGreaterThan(0);
  });

  it("edits, reorders and removes draft lessons and sections before saving", async () => {
    mount(); await details();
    addSection("Getting started");
    await addLesson(1, { title: "Welcome", minutes: "10", url: "https://youtu.be/a" });
    await addLesson(1, { title: "Tools", minutes: "5", url: "https://youtu.be/b" });
    fireEvent.click(screen.getByRole("button", { name: "Move Tools up" }));
    fireEvent.click(screen.getByRole("button", { name: "Edit Welcome" }));
    const group = await screen.findByRole("group", { name: "Edit lesson 1.2" });
    fireEvent.change(within(group).getByLabelText(/^Lesson title/), { target: { value: "Welcome video" } });
    fireEvent.click(within(group).getByRole("button", { name: "Save lesson" }));
    await waitFor(() => expect(screen.queryByRole("group", { name: "Edit lesson 1.2" })).not.toBeInTheDocument());
    addSection("Remove me");
    fireEvent.click(within(await screen.findByRole("group", { name: "New lesson in section 2" })).getByRole("button", { name: "Cancel" }));
    fireEvent.click(screen.getByRole("button", { name: "Remove section 2" }));
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    fireEvent.submit(await screen.findByRole("form", { name: "Review and create" }));
    await screen.findByRole("heading", { name: "Saved course editor" });
    expect(coursesApi.addSection).toHaveBeenCalledTimes(1);
    expect(coursesApi.addLesson).toHaveBeenNthCalledWith(1, "course-1", "section-1", expect.objectContaining({ title: "Tools" }));
    expect(coursesApi.addLesson).toHaveBeenNthCalledWith(2, "course-1", "section-1", expect.objectContaining({ title: "Welcome video" }));
  });

  it("retries only the remaining writes after a failure", async () => {
    const original = vi.mocked(coursesApi.addLesson).getMockImplementation()!;
    vi.mocked(coursesApi.addLesson).mockImplementationOnce(original).mockRejectedValueOnce(new Error("Second lesson is temporarily unavailable"));
    mount();
    fireEvent.submit(await buildTwoSections());
    expect(await screen.findByText("Second lesson is temporarily unavailable")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open saved draft" })).toHaveAttribute("href", "/admin/courses/course-1");
    expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Retry remaining steps" }));
    await screen.findByRole("heading", { name: "Saved course editor" });
    expect(coursesApi.create).toHaveBeenCalledTimes(1);
    expect(coursesApi.addSection).toHaveBeenCalledTimes(2);
    expect(coursesApi.addLesson).toHaveBeenCalledTimes(4);
    expect(coursesApi.addLesson).toHaveBeenNthCalledWith(3, "course-1", "section-1", expect.objectContaining({ title: "Tools" }));
  });

  it("stops without duplicating when a saved section cannot be identified", async () => {
    vi.mocked(coursesApi.addSection).mockResolvedValueOnce({ course: { ...course, sections: [] } });
    mount();
    fireEvent.submit(await buildTwoSections());
    expect(await screen.findByText(/identifier was missing/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Retry remaining steps" })).toBeDisabled();
    expect(coursesApi.addSection).toHaveBeenCalledTimes(1);
    expect(coursesApi.addLesson).not.toHaveBeenCalled();
  });

  it("shows required markers and rejects blank details", async () => {
    mount();
    const form = await screen.findByRole("form", { name: "Course details" });
    expect(form.querySelectorAll(".required-mark")).toHaveLength(3);
    fireEvent.submit(form);
    expect(await within(form).findByText(/Title is required/)).toBeInTheDocument();
    expect(screen.queryByRole("form", { name: "Curriculum" })).not.toBeInTheDocument();
  });

  it("keeps details and curriculum when moving back", async () => {
    mount(); await details();
    addSection("Getting started");
    fireEvent.click(within(await screen.findByRole("group", { name: "New lesson in section 1" })).getByRole("button", { name: "Cancel" }));
    fireEvent.click(screen.getByRole("button", { name: "Previous" }));
    expect(screen.getByLabelText(/^Title/)).toHaveValue("Design foundations");
    fireEvent.submit(screen.getByRole("form", { name: "Course details" }));
    expect(await screen.findByLabelText("Section 1 title")).toHaveValue("Getting started");
    expect(coursesApi.create).not.toHaveBeenCalled();
  });

  it("rejects unsupported artwork", async () => {
    mount();
    await screen.findByRole("form", { name: "Course details" });
    fireEvent.change(screen.getByLabelText("Course thumbnail", { selector: "input" }), { target: { files: [new File(["svg"], "logo.svg", { type: "image/svg+xml" })] } });
    expect(screen.getByRole("alert")).toHaveTextContent("JPG, PNG or WebP");
    expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Clear selection" }));
    expect(screen.getByRole("button", { name: "Next" })).toBeEnabled();
  });

  it("creates only the details for an administrator without content permission", async () => {
    mount((permission?: string) => permission !== "courses.update");
    const form = await screen.findByRole("form", { name: "Course details" });
    fireEvent.change(within(form).getByRole("combobox", { name: /categor/i }), { target: { value: "7" } });
    fireEvent.change(screen.getByLabelText(/^Title/), { target: { value: "Design foundations" } });
    fireEvent.change(screen.getByLabelText(/^Summary/), { target: { value: "Learn design" } });
    fireEvent.submit(form);
    fireEvent.submit(await screen.findByRole("form", { name: "Review and create" }));
    await screen.findByRole("heading", { name: "Saved course editor" });
    expect(coursesApi.addSection).not.toHaveBeenCalled();
    expect(coursesApi.addLesson).not.toHaveBeenCalled();
  });
});
