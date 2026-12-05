import type { referenceTypes } from "./constants";
export type ReferenceType = (typeof referenceTypes)[number];

export type ReferenceItem = {
  id: number;
  name_en: string;
  name_ar: string;
  slug: string;
  status: string;
  code: string | null;
  parent_id: number | null;
  sort_order: number | null;
  created_at: string | null;
};

export type ReferenceMutation = {
  name_en: string;
  name_ar: string;
  slug?: string;
  status: string;
  parent_id?: number | null;
  code?: string;
  sort_order?: number;
};
