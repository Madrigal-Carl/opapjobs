import { reopeningNeedsNewDate, todayIso } from '@/data/system/selectors';
import type { Today } from '@/data/system/selectors';
import type { JobPostRecord } from '@/data/system/types';

export type JobPostDialogKind = 'close' | 'reopen' | 'archive' | 'restore';

export type JobPostDialogCopy = {
    title: string;
    description: string;
    consequences: string[];
    confirmLabel: string;
    pause?: boolean;
    destructive: boolean;
    testId: string;
};

const dateFormat = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
});

function closingDateLabel(value: string): string {
    return dateFormat.format(new Date(`${value.slice(0, 10)}T00:00:00.000Z`));
}

function applicationsPhrase(count: number, one: string, many: string): string {
    return `${count} ${count === 1 ? one : many}`;
}

/**
 * Wording for the close, reopen, archive and restore dialogs, shared by the
 * Job posts list and the job post page so both say the same thing.
 */
export function jobPostDialogCopy(
    kind: JobPostDialogKind,
    post: Pick<JobPostRecord, 'jobTitle' | 'closingDate'>,
    applications: number,
    today: Today = todayIso(),
): JobPostDialogCopy {
    const title = `“${post.jobTitle}”`;

    if (kind === 'close') {
        return {
            title: 'Close this job post?',
            description: `${title} stops accepting applications straight away.`,
            consequences: [
                `${applicationsPhrase(applications, 'application stays attached and keeps its stage', 'applications stay attached and keep their stages')}.`,
                'Its display status becomes Closed straight away.',
                'Reopen it at any time — reopening asks for a new closing date if the current one has passed.',
            ],
            confirmLabel: 'Close job post',
            pause: true,
            destructive: false,
            testId: 'confirm-job-post-close',
        };
    }

    if (kind === 'reopen') {
        const closingLine = reopeningNeedsNewDate(post, today)
            ? 'The closing date has passed, so pick a new one below.'
            : post.closingDate === null
              ? 'It has no closing date, so it stays Active until you close it.'
              : `It keeps its closing date of ${closingDateLabel(post.closingDate)} and shows as Active until then.`;

        return {
            title: 'Reopen this job post?',
            description: `${title} goes back to accepting applications.`,
            consequences: [
                closingLine,
                `${applicationsPhrase(applications, 'application keeps its stage', 'applications keep their stages')} and history.`,
                'It appears to applicants again straight away.',
            ],
            confirmLabel: 'Reopen job post',
            destructive: false,
            testId: 'confirm-job-post-reopen',
        };
    }

    if (kind === 'archive') {
        return {
            title: 'Archive this job post?',
            description: `${title} disappears from every list and picker straight away.`,
            consequences: [
                `${applicationsPhrase(applications, 'application stays', 'applications stay')} readable by the Agency, and applicants keep seeing their stage.`,
                'Its screening questions and answers are kept with it.',
                'Restore keeps its closing date — a past date comes back as Expired until a new one is set.',
            ],
            confirmLabel: 'Archive job post',
            destructive: true,
            testId: 'confirm-job-post-archive',
        };
    }

    const restoreClosingLine =
        post.closingDate === null
            ? 'With no closing date it comes back as Active.'
            : post.closingDate < today
              ? `Its closing date of ${closingDateLabel(post.closingDate)} has passed, so it returns as Expired until a new date is set.`
              : `It keeps its closing date of ${closingDateLabel(post.closingDate)} and comes back as Active.`;

    return {
        title: 'Restore this job post?',
        description: `${title} returns to every list and picker.`,
        consequences: [
            restoreClosingLine,
            `${applicationsPhrase(applications, 'application is', 'applications are')} unchanged.`,
            'No new closing date is required to restore it.',
        ],
        confirmLabel: 'Restore job post',
        destructive: false,
        testId: 'confirm-job-post-restore',
    };
}
