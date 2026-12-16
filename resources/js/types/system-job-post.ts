import type { JobPostRow } from '@/types/job-post';

/** One row of the superadmin Job posts list (`SystemJobPostRowResource`). */
export type SystemJobPostRow = JobPostRow & {
    agency: { id: number; name: string } | null;
};
