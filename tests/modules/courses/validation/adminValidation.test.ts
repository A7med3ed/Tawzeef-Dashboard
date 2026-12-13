import { describe, expect, it } from "vitest";
import {backendPage} from "@/shared/utils/pagination/backendPage";
import {filterSchema} from "@/shared/validation/filters/filterSchema";
import { lessonSchema, metadataSchema, thumbnailSchema } from "@/modules/courses/validation/courseSchemas";

describe("admin form validation", () => {
  it("allows string request IDs and UUID job IDs but rejects invalid numeric owner IDs", async () => {
    const schema = filterSchema({ request_id: "", job_id: "", organization_id: "", page: 1 });
    await expect(schema.validate({ request_id: "req-123", job_id: "job-uuid", organization_id: "12", page: 2 })).resolves.toBeTruthy();
    await expect(schema.validate({ organization_id: "-2", page: 1 })).rejects.toThrow("positive ID");
  });
  it("rejects reversed date ranges", async () => {
    await expect(filterSchema({ applied_from: "", applied_to: "", page: 1 }).validate({ applied_from: "2026-02-02", applied_to: "2026-02-01", page: 1 })).rejects.toThrow("end date");
  });
  it("normalizes invalid URL page numbers safely", () => {
    for (const value of ["NaN", "0", "-1", "1.5", "Infinity", ""]) expect(backendPage(value)).toBe(1);
    expect(backendPage("21")).toBe(21);
  });
  it("requires non-whitespace course details", async () => {
    await expect(metadataSchema.validate({ category_id: "7", title: " ", description: "Learn" })).rejects.toThrow("Title is required");
  });
  it("requires rights evidence, an approved HTTPS URL and integer duration", async () => {
    const valid = { title: "Lesson", video_url: "https://youtu.be/abc", duration_seconds: 60, rights_basis: "owned", rights_reference: "" };
    await expect(lessonSchema.validate(valid)).resolves.toBeTruthy();
    await expect(lessonSchema.validate({ ...valid, duration_seconds: 1.5 })).rejects.toThrow("at least 1 second");
    await expect(lessonSchema.validate({ ...valid, rights_basis: "licensed" })).rejects.toThrow("rights reference");
    await expect(lessonSchema.validate({ ...valid, video_url: "https://youtube.com.attacker.test/video" })).rejects.toThrow("HTTPS YouTube or Vimeo");
    await expect(thumbnailSchema.validate(new File(["svg"], "a.svg", { type: "image/svg+xml" }))).rejects.toThrow("JPG, PNG or WebP");
  });
});
