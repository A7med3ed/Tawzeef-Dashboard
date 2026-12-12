import { describe, expect, it } from "vitest";
import { detectVideoSource, formatDuration, joinDuration, lessonPayload, splitDuration } from "@/modules/courses/utils/curriculum/lessonDraft";
import { curriculumIssues, moveItem } from "@/modules/courses/utils/curriculum/draftCurriculum";

describe("lesson draft helpers", () => {
  it("converts between seconds and minute/second inputs", () => {
    expect(splitDuration(605)).toEqual({ minutes: "10", seconds: "5" });
    expect(splitDuration("")).toEqual({ minutes: "", seconds: "" });
    expect(joinDuration("10", "5")).toBe(605);
    expect(joinDuration("", "45")).toBe(45);
    expect(joinDuration("", "")).toBe("");
  });

  it("formats learning time for people", () => {
    expect(formatDuration(45)).toBe("45 s");
    expect(formatDuration(600)).toBe("10 min");
    expect(formatDuration(605)).toBe("10 min 5 s");
    expect(formatDuration(3900)).toBe("1 h 5 min");
  });

  it("recognises approved video sources only", () => {
    const hosts = [{ id: 1, name: "Academy CDN", hostname: "video.example.com", mode: "mp4" as const, is_active: true, lesson_count: 0 }];
    expect(detectVideoSource("https://youtu.be/abc", hosts).kind).toBe("youtube");
    expect(detectVideoSource("https://player.vimeo.com/video/1", hosts).kind).toBe("vimeo");
    expect(detectVideoSource("https://video.example.com/intro.mp4", hosts)).toEqual({ kind: "custom", host: "Academy CDN" });
    expect(detectVideoSource("https://video.example.com/intro", hosts).kind).toBe("unsupported");
    expect(detectVideoSource("http://youtu.be/abc", hosts).kind).toBe("unsupported");
    expect(detectVideoSource("https://youtube.com.attacker.test/v", hosts).kind).toBe("unsupported");
    expect(detectVideoSource(" ", hosts).kind).toBe("empty");
  });

  it("builds the API payload without rights text for owned videos", () => {
    expect(lessonPayload({ title: " Intro ", description: " ", video_url: " https://youtu.be/a ", duration_seconds: 90, rights_basis: "owned", rights_reference: "ignored" }))
      .toEqual({ title: "Intro", description: null, video_url: "https://youtu.be/a", duration_seconds: 90, rights_basis: "owned", rights_reference: null });
  });

  it("reorders items and lists curriculum problems", () => {
    expect(moveItem(["a", "b", "c"], 2, -1)).toEqual(["a", "c", "b"]);
    expect(moveItem(["a"], 0, 1)).toEqual(["a"]);
    expect(curriculumIssues([{ key: "s", title: " ", lessons: [] }], true)).toHaveLength(3);
  });
});
