import { BookOpen, Clock3, Image, Layers, PlayCircle } from "lucide-react";
import type { AdminCourse } from "@/modules/courses/services/coursesApi";
import { formatDuration } from "@/modules/courses/utils/curriculum/lessonDraft";
import { EmptyState } from "@/shared/components/feedback/AsyncState";
import { StatusPill } from "@/shared/components/records/StatusPill";
import { formatMoney } from "@/shared/utils/money/formatMoney";
import { tr } from "@/i18n";
import { useT } from "@/i18n/react";

/** What a learner sees, including lessons that are still drafts (marked by status). */
export function CoursePreview({ course }: { course: AdminCourse }) {
  useT();
  const lessons = course.sections.reduce((total, section) => total + section.lessons.length, 0);
  return <section className="course-preview">
    <div className="course-preview__hero">
      {course.thumbnail_url ? <img alt="" src={course.thumbnail_url} decoding="async" /> : <div className="course-preview__placeholder"><Image size={38} /></div>}
      <div>
        <span className="eyebrow">{course.category.name}</span>
        <h2>{course.title}</h2>
        <p className="pre-wrap">{course.description}</p>
        <div className="course-review-card__facts">
          <StatusPill value={course.status} />
          <span className="status-pill">{course.price_amount ? formatMoney(course.price_amount, course.price_currency) : tr("courses:courseCreatePage.free")}</span>
          <span><Layers aria-hidden="true" size={14} />{tr("courses:curriculumBuilder.sectionCount", { count: course.sections.length })}</span>
          <span><BookOpen aria-hidden="true" size={14} />{tr("courses:curriculumBuilder.lessonCount", { count: lessons })}</span>
          <span><Clock3 aria-hidden="true" size={14} />{formatDuration(course.total_duration_seconds)}</span>
        </div>
      </div>
    </div>
    {course.sections.length ? <ol className="course-outline course-outline--preview">{course.sections.map((section) => <li key={section.id}>
      <div className="course-outline__section"><span className="course-section__number">{section.position}</span><strong>{section.title}</strong><small>{formatDuration(section.lessons.reduce((total, lesson) => total + lesson.duration_seconds, 0))}</small></div>
      {section.lessons.length ? <ol>{section.lessons.map((lesson) => <li key={lesson.id}><span><PlayCircle aria-hidden="true" size={14} />{lesson.title}</span><span className="course-outline__meta"><small>{formatDuration(lesson.duration_seconds)}</small>{lesson.status !== "published" ? <StatusPill value={lesson.status} /> : null}</span></li>)}</ol> : <EmptyState icon={BookOpen} size="compact" message={tr("courses:courseDetailPage.noLessonsHaveBeenAddedTo")} />}
    </li>)}</ol> : <EmptyState icon={Layers} size="compact" message={tr("courses:courseDetailPage.noCourseSectionsHaveBeenAdded")} />}
  </section>;
}
