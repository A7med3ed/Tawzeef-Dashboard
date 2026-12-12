import { useQuery } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, BookOpen, Clock3, Layers, Pencil, PlayCircle, Plus, Trash2 } from "lucide-react";
import { useState, type KeyboardEvent } from "react";
import { LessonDraftEditor } from "@/modules/courses/components/builder/LessonDraftEditor";
import { coursesApi } from "@/modules/courses/services/coursesApi";
import { draftKey, lessonCount, moveItem, totalDuration, type DraftSection } from "@/modules/courses/utils/curriculum/draftCurriculum";
import { detectVideoSource, emptyLessonDraft, formatDuration, type LessonDraft } from "@/modules/courses/utils/curriculum/lessonDraft";
import { EmptyState } from "@/shared/components/feedback/AsyncState";
import { tr } from "@/i18n";
import { useT } from "@/i18n/react";

export type BuilderEditing = { section: string; lesson: string | null } | null;

function sourceName(url: string, hosts: Parameters<typeof detectVideoSource>[1]) {
  const source = detectVideoSource(url, hosts);
  if (source.kind === "youtube") return tr("courses:videoSource.youtube");
  if (source.kind === "vimeo") return tr("courses:videoSource.vimeo");
  if (source.kind === "custom") return source.host ?? tr("courses:videoSource.customHost");
  return tr("courses:videoSource.customHost");
}

/** Builds the whole curriculum locally: many sections, many lessons each, in order. */
export function CurriculumBuilder({ sections, onChange, editing, onEditingChange }: { sections: DraftSection[]; onChange: (sections: DraftSection[]) => void; editing: BuilderEditing; onEditingChange: (editing: BuilderEditing) => void }) {
  useT();
  const [newSection, setNewSection] = useState("");
  const hosts = useQuery({ queryKey: ["course-video-hosts"], queryFn: ({ signal }) => coursesApi.videoHosts(signal), staleTime: 30_000 });
  const hostItems = hosts.data?.items ?? [];
  const update = (key: string, change: (section: DraftSection) => DraftSection) => onChange(sections.map((section) => section.key === key ? change(section) : section));
  const addSection = () => {
    const title = newSection.trim();
    if (!title) return;
    const section: DraftSection = { key: draftKey("section"), title, lessons: [] };
    onChange([...sections, section]);
    setNewSection("");
    if (!editing) onEditingChange({ section: section.key, lesson: null });
  };
  const saveLesson = (section: DraftSection, lessonKey: string | null, values: LessonDraft) => {
    update(section.key, (current) => ({ ...current, lessons: lessonKey ? current.lessons.map((lesson) => lesson.key === lessonKey ? { ...values, key: lessonKey } : lesson) : [...current.lessons, { ...values, key: draftKey("lesson") }] }));
    onEditingChange(null);
  };
  const removeSection = (key: string) => { onChange(sections.filter((section) => section.key !== key)); if (editing?.section === key) onEditingChange(null); };
  const enterAdds = (event: KeyboardEvent<HTMLInputElement>) => { if (event.key === "Enter") { event.preventDefault(); addSection(); } };

  return <div className="curriculum-builder">
    <div className="curriculum-builder__totals" aria-live="polite">
      <span><Layers aria-hidden="true" size={15} />{tr("courses:curriculumBuilder.sectionCount", { count: sections.length })}</span>
      <span><BookOpen aria-hidden="true" size={15} />{tr("courses:curriculumBuilder.lessonCount", { count: lessonCount(sections) })}</span>
      <span><Clock3 aria-hidden="true" size={15} />{formatDuration(totalDuration(sections))}</span>
    </div>
    {sections.length ? <ol className="builder-sections">{sections.map((section, sectionIndex) => {
      const number = sectionIndex + 1;
      return <li className="builder-section" key={section.key}>
        <header className="builder-section__header">
          <span className="course-section__number">{number}</span>
          <input aria-label={tr("courses:curriculumBuilder.sectionTitleNumber", { number })} maxLength={180} placeholder={tr("courses:curriculumBuilder.sectionTitlePlaceholder")} value={section.title} onChange={(event) => update(section.key, (current) => ({ ...current, title: event.target.value }))} />
          <div className="lesson-card__actions">
            <button aria-label={tr("courses:curriculumBuilder.moveSectionUp", { number })} className="icon-action" disabled={sectionIndex === 0} onClick={() => onChange(moveItem(sections, sectionIndex, -1))} type="button"><ArrowUp size={15} /></button>
            <button aria-label={tr("courses:curriculumBuilder.moveSectionDown", { number })} className="icon-action" disabled={sectionIndex === sections.length - 1} onClick={() => onChange(moveItem(sections, sectionIndex, 1))} type="button"><ArrowDown size={15} /></button>
            <button aria-label={tr("courses:curriculumBuilder.removeSection", { number })} className="icon-action icon-action--danger" onClick={() => removeSection(section.key)} type="button"><Trash2 size={15} /></button>
          </div>
        </header>
        <div className="builder-section__body">
          {section.lessons.length ? <ol className="builder-lessons">{section.lessons.map((lesson, lessonIndex) => editing?.section === section.key && editing.lesson === lesson.key
            ? <li key={lesson.key}><LessonDraftEditor initial={lesson} isNew={false} label={tr("courses:curriculumBuilder.editLessonNumber", { number: `${number}.${lessonIndex + 1}` })} onSave={(values) => saveLesson(section, lesson.key, values)} onCancel={() => onEditingChange(null)} /></li>
            : <li className="builder-lesson" key={lesson.key}>
              <span className="lesson-card__position">{number}.{lessonIndex + 1}</span>
              <span className="builder-lesson__text"><strong>{lesson.title}</strong><small><PlayCircle aria-hidden="true" size={12} />{sourceName(lesson.video_url, hostItems)} · {formatDuration(Number(lesson.duration_seconds || 0))}</small></span>
              <div className="lesson-card__actions">
                <button aria-label={tr("courses:curriculumBuilder.editLesson", { title: lesson.title })} className="icon-action" disabled={Boolean(editing)} onClick={() => onEditingChange({ section: section.key, lesson: lesson.key })} type="button"><Pencil size={15} /></button>
                <button aria-label={tr("courses:curriculumBuilder.moveLessonUp", { title: lesson.title })} className="icon-action" disabled={lessonIndex === 0} onClick={() => update(section.key, (current) => ({ ...current, lessons: moveItem(current.lessons, lessonIndex, -1) }))} type="button"><ArrowUp size={15} /></button>
                <button aria-label={tr("courses:curriculumBuilder.moveLessonDown", { title: lesson.title })} className="icon-action" disabled={lessonIndex === section.lessons.length - 1} onClick={() => update(section.key, (current) => ({ ...current, lessons: moveItem(current.lessons, lessonIndex, 1) }))} type="button"><ArrowDown size={15} /></button>
                <button aria-label={tr("courses:curriculumBuilder.removeLesson", { title: lesson.title })} className="icon-action icon-action--danger" onClick={() => update(section.key, (current) => ({ ...current, lessons: current.lessons.filter((item) => item.key !== lesson.key) }))} type="button"><Trash2 size={15} /></button>
              </div>
            </li>)}</ol> : editing?.section === section.key && editing.lesson === null ? null : <p className="builder-section__empty">{tr("courses:curriculumBuilder.noLessonsYet")}</p>}
          {editing?.section === section.key && editing.lesson === null
            ? <LessonDraftEditor initial={emptyLessonDraft()} isNew label={tr("courses:curriculumBuilder.newLessonInSection", { number })} onSave={(values) => saveLesson(section, null, values)} onCancel={() => onEditingChange(null)} />
            : <button aria-label={tr("courses:curriculumBuilder.addLessonToSection", { number })} className="button button--secondary button--small builder-section__add" disabled={Boolean(editing)} onClick={() => onEditingChange({ section: section.key, lesson: null })} type="button"><Plus aria-hidden="true" size={15} />{tr("courses:curriculumBuilder.addLesson")}</button>}
        </div>
      </li>;
    })}</ol> : <EmptyState icon={Layers} size="compact" message={tr("courses:curriculumBuilder.startWithASection")} />}
    <div className="builder-add-section">
      <input aria-label={tr("courses:curriculumBuilder.newSectionTitle")} maxLength={180} placeholder={tr("courses:curriculumBuilder.newSectionPlaceholder")} value={newSection} onChange={(event) => setNewSection(event.target.value)} onKeyDown={enterAdds} />
      <button className="button button--primary" disabled={!newSection.trim()} onClick={addSection} type="button"><Plus aria-hidden="true" size={16} />{tr("courses:curriculumBuilder.addSection")}</button>
    </div>
  </div>;
}
