import type { CourseLesson, CourseVideoHost, LessonMutation } from "@/modules/courses/services/coursesApi";
import { tr } from "@/i18n";

/** Editable lesson values as typed by an administrator (empty strings, not nulls). */
export type LessonDraft = {
  title: string;
  description: string;
  video_url: string;
  duration_seconds: number | "";
  rights_basis: string;
  rights_reference: string;
};

export const rightsBases = ["owned", "licensed", "creative_commons"] as const;

export const emptyLessonDraft = (): LessonDraft => ({ title: "", description: "", video_url: "", duration_seconds: "", rights_basis: "owned", rights_reference: "" });

export function lessonDraftFrom(lesson: CourseLesson): LessonDraft {
  return {
    title: lesson.title,
    description: lesson.description ?? "",
    video_url: lesson.normalized_video_url ?? lesson.video.sdk_url ?? lesson.video.embed_url,
    duration_seconds: lesson.duration_seconds,
    rights_basis: lesson.rights_basis,
    rights_reference: lesson.rights_reference ?? "",
  };
}

export function lessonPayload(draft: LessonDraft): LessonMutation {
  return {
    title: draft.title.trim(),
    description: draft.description.trim() || null,
    video_url: draft.video_url.trim(),
    duration_seconds: Number(draft.duration_seconds),
    rights_basis: draft.rights_basis,
    rights_reference: draft.rights_basis === "owned" ? null : draft.rights_reference.trim() || null,
  };
}

/** Splits seconds into the hour/minute/second fields shown by the duration input; lessons have no upper length. */
export function splitDuration(value: number | ""): { hours: string; minutes: string; seconds: string } {
  if (value === "" || !Number.isFinite(value)) return { hours: "", minutes: "", seconds: "" };
  return { hours: String(Math.floor(value / 3600)), minutes: String(Math.floor((value % 3600) / 60)), seconds: String(value % 60) };
}

export function joinDuration(hours: string, minutes: string, seconds: string): number | "" {
  if (hours.trim() === "" && minutes.trim() === "" && seconds.trim() === "") return "";
  const part = (text: string) => Math.max(0, Math.floor(Number(text || "0")) || 0);
  return part(hours) * 3600 + part(minutes) * 60 + part(seconds);
}

export function formatDuration(totalSeconds: number) {
  const seconds = Math.max(0, Math.round(totalSeconds));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const rest = seconds % 60;
  if (hours) {
    if (rest) return tr("courses:duration.hoursMinutesSeconds", { hours, minutes, seconds: rest });
    return minutes ? tr("courses:duration.hoursMinutes", { hours, minutes }) : tr("courses:duration.hours", { hours });
  }
  if (minutes) return rest ? tr("courses:duration.minutesSeconds", { minutes, seconds: rest }) : tr("courses:duration.minutes", { minutes });
  return tr("courses:duration.seconds", { seconds: rest });
}

export type VideoSource = { kind: "empty" | "youtube" | "vimeo" | "custom" | "unsupported"; host?: string };

const youtubeHosts = new Set(["youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be", "youtube-nocookie.com", "www.youtube-nocookie.com"]);
const vimeoHosts = new Set(["vimeo.com", "www.vimeo.com", "player.vimeo.com"]);

/** Mirrors the schema's approved-source rule so the form can say which player will be used. */
export function detectVideoSource(value: string, hosts: CourseVideoHost[]): VideoSource {
  const text = value.trim();
  if (!text) return { kind: "empty" };
  try {
    const url = new URL(text);
    if (url.protocol !== "https:" || url.username || url.password || url.port) return { kind: "unsupported" };
    if (youtubeHosts.has(url.hostname)) return { kind: "youtube" };
    if (vimeoHosts.has(url.hostname)) return { kind: "vimeo" };
    const host = hosts.find((item) => item.is_active && item.hostname === url.hostname);
    if (host && url.pathname !== "/" && (host.mode === "embed" || /\.mp4$/i.test(url.pathname))) return { kind: "custom", host: host.name };
    return { kind: "unsupported" };
  } catch {
    return { kind: "unsupported" };
  }
}

export function providerLabel(provider: string) {
  if (provider === "youtube") return tr("courses:videoSource.youtube");
  if (provider === "vimeo") return tr("courses:videoSource.vimeo");
  return tr("courses:videoSource.customHost");
}

export function rightsLabel(value: string) {
  if (value === "licensed") return tr("courses:lessonFields.rightsLicensed");
  if (value === "creative_commons") return tr("courses:lessonFields.rightsCreativeCommons");
  return tr("courses:lessonFields.rightsOwned");
}
