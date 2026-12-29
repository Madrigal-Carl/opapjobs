import type { Pathway } from '@/types/agency';

export type SystemSubcategory = {
    id: number;
    name: string;
    archived: boolean;
    job_posts_count: number;
};

/** One category of the superadmin Categories page (`SystemCategoryResource`). */
export type SystemCategory = SystemSubcategory & {
    pathway: Pathway;
    subcategories: SystemSubcategory[];
};
