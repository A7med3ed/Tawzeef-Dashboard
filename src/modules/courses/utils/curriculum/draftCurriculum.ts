import type { LessonDraft } from "./lessonDraft";
import { tr } from "@/i18n";

export type DraftLesson = LessonDraft & { key: string };
export type DraftSection = { key: string; title: string; lessons: DraftLesson[] };

let sequence = 0;
export const draftKey = (prefix: string) => `${prefix}-${++sequence}`;

export function moveItem<T>(items: T[], index: number, direction: -1 | 1): T[] {
  const target = index + direction;
  if (index < 0 || target < 0 || target >= items.length) return items;
  const next = [...items];
  [next[index], next[target]] = [next[target]!, next[index]!];
  return next;
}

export const lessonCount = (sections: DraftSection[]) => sections.reduce((total, section) => total + section.lessons.length, 0);
export const totalDuration = (sections: DraftSection[]) => sections.reduce((total, section) => total + section.lessons.reduce((sum, lesson) => sum + Number(lesson.duration_seconds || 0), 0), 0);

/** Problems that block moving from the curriculum step to review. */
export function curriculumIssues(sections: DraftSection[], editing: boolean): string[] {
  const issues: string[] = [];
  if (editing) issues.push(tr("courses:curriculumBuilder.saveOrCancelTheOpenLesson"));
  if (!sections.length) issues.push(tr("courses:curriculumBuilder.addAtLeastOneSection"));
  sections.forEach((section, index) => {
    if (!section.title.trim()) issues.push(tr("courses:curriculumBuilder.sectionNeedsATitle", { number: index + 1 }));
    if (!section.lessons.length) issues.push(tr("courses:curriculumBuilder.sectionNeedsALesson", { number: index + 1 }));
  });
  return issues;
}
