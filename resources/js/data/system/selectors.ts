import type { JobPostDisplayStatus } from '@/types/job-post';
import type { JobPostRecord } from './types';

export type Today = string;

/** ISO date (YYYY-MM-DD) suitable for comparing against closing dates. */
export function todayIso(date: Date = new Date()): Today {
    return date.toISOString().slice(0, 10);
}

/** True when reopening requires a new closing date (§8.2). */
export function reopeningNeedsNewDate(
    post: Pick<JobPostRecord, 'closingDate'>,
    today: Today = todayIso(),
): boolean {
    return post.closingDate !== null && post.closingDate < today;
}

/** Job-post status labels, used by filters and pills throughout. */
export const DISPLAY_STATUS_LABELS: Record<JobPostDisplayStatus, string> = {
    active: 'Active',
    expired: 'Expired',
    closed: 'Closed',
    archived: 'Archived',
};
