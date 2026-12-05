import { coursesCatalogApi } from "./catalog/api";
import { coursesCategoriesApi } from "./categories/api";
import { coursesCurriculumApi } from "./curriculum/api";
import { coursesVideoHostsApi } from "./videoHosts/api";

/** Public feature API; endpoint implementations are grouped by concern. */
export const coursesApi = {
  ...coursesCatalogApi,
  ...coursesCurriculumApi,
  ...coursesVideoHostsApi,
  ...coursesCategoriesApi,
};

export type * from "./catalog/types";
