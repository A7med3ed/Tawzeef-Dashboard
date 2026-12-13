export type CourseCategory = {
  id: number;
  parent_id: number | null;
  name: string;
  slug: string;
  is_active: boolean;
  children: CourseCategory[];
};

export type CourseLesson = {
  id: string;
  title: string;
  description: string | null;
  position: number;
  duration_seconds: number;
  status: string;
  video: {
    provider: string;
    video_id: string;
    embed_url: string;
    sdk_url: string | null;
    hostname?: string;
    mode?: "embed" | "mp4";
  };
  normalized_video_url?: string;
  rights_basis: string;
  rights_reference: string | null;
};

export type CourseSection = {
  id: string;
  title: string;
  position: number;
  lessons: CourseLesson[];
};

export type AdminCourse = {
  id: string;
  category: { id: number; name: string; slug: string };
  category_id?: number;
  title: string;
  slug: string;
  description: string;
  status: string;
  total_duration_seconds: number;
  price_amount?: number;
  price_currency?: string;
  thumbnail_url: string | null;
  published_at: string | null;
  archived_at?: string | null;
  deleted_at?: string | null;
  sections: CourseSection[];
  enrollment_summary?: {
    total: number;
    in_progress: number;
    completed: number;
    completion_rate: number;
    average_progress: number;
  };
  created_at: string | null;
  updated_at: string | null;
};

export type CourseFilters = {
  search?: string;
  category_id?: string;
  status?: string;
  page?: number;
};

export type CourseMutation = {
  category_id: number;
  title: string;
  description: string;
  price_amount?: number;
  price_currency?: string;
};

export type CourseVideoHost = {
  id: number;
  name: string;
  hostname: string;
  mode: "embed" | "mp4";
  is_active: boolean;
  /** Lessons playing from this host; hostname and mode lock while above zero. */
  lesson_count: number;
};

export type LessonMutation = {
  title: string;
  description: string | null;
  video_url: string;
  duration_seconds: number;
  rights_basis: string;
  rights_reference: string | null;
};
