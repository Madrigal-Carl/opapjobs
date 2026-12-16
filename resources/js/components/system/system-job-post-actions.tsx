import { router } from '@inertiajs/react';
import {
    Archive,
    ArchiveRestore,
    CircleX,
    Eye,
    Pencil,
    RotateCcw,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { ModalField, modalInputClasses } from '@/components/modal';
import { ConfirmDialog } from '@/components/system/confirm-dialog';
import {
    SystemRowMenu,
    type SystemRowAction,
} from '@/components/system/system-row-menu';
import { Input } from '@/components/ui/input';
import {
    jobPostDialogCopy,
    type JobPostDialogKind,
} from '@/data/system/job-post-dialog-copy';
import { reopeningNeedsNewDate, todayIso } from '@/data/system/selectors';
import { edit, show, status } from '@/routes/dashboard/system/job-posts';
import type { JobPostRow } from '@/types/job-post';

type JobPostSummary = Pick<
    JobPostRow,
    'id' | 'job_title' | 'display_status' | 'closing_date'
>;

/**
 * Close, reopen, archive and restore for one job post from the superadmin
 * console, each behind a confirmation. Render `dialog` next to whatever calls
 * `request`.
 */
export function useSystemJobPostStatus(
    post: JobPostSummary,
    applications: number,
): { request: (kind: JobPostDialogKind) => void; dialog: ReactNode } {
    const [pending, setPending] = useState<JobPostDialogKind | null>(null);
    const [closingDate, setClosingDate] = useState('');
    const [dateError, setDateError] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);
    const dates = { jobTitle: post.job_title, closingDate: post.closing_date };
    // Without a new date, a post whose closing date has passed would come straight back as expired.
    const needsDate = pending === 'reopen' && reopeningNeedsNewDate(dates);

    function request(kind: JobPostDialogKind) {
        setClosingDate('');
        setDateError(null);
        setPending(kind);
    }

    function confirm() {
        if (needsDate && (closingDate === '' || closingDate < todayIso())) {
            setDateError(
                'Pick today or a later date — the old closing date has passed.',
            );
            return;
        }

        router.post(
            status(post.id).url,
            { action: pending, closing_date: needsDate ? closingDate : null },
            {
                preserveScroll: true,
                onStart: () => setSaving(true),
                onFinish: () => setSaving(false),
                onSuccess: () => setPending(null),
                onError: (errors) => {
                    if (needsDate && errors.closing_date) {
                        setDateError(errors.closing_date);
                        return;
                    }

                    toast.error(
                        errors.closing_date ??
                            errors.action ??
                            'That didn’t save. Try again.',
                    );
                },
            },
        );
    }

    if (pending === null) {
        return { request, dialog: null };
    }

    const copy = jobPostDialogCopy(pending, dates, applications);

    return {
        request,
        dialog: (
            <ConfirmDialog
                open
                onOpenChange={(open) => {
                    if (!open) {
                        setPending(null);
                    }
                }}
                title={copy.title}
                description={copy.description}
                consequences={copy.consequences}
                confirmLabel={copy.confirmLabel}
                destructive={copy.destructive}
                pause={copy.pause}
                data-testid={copy.testId}
                busy={saving}
                onConfirm={confirm}
            >
                {needsDate && (
                    <ModalField
                        label="New closing date"
                        htmlFor="reopen-closing-date"
                        error={dateError ?? undefined}
                        hint="The current closing date has passed, so pick a new one."
                    >
                        <Input
                            id="reopen-closing-date"
                            type="date"
                            required
                            value={closingDate}
                            onChange={(event) => {
                                setClosingDate(event.target.value);
                                setDateError(null);
                            }}
                            aria-invalid={dateError ? true : undefined}
                            className={modalInputClasses}
                            data-testid="input-reopen-closing-date"
                        />
                    </ModalField>
                )}
            </ConfirmDialog>
        ),
    };
}

/** The staff row menu's items, plus Restore for an archived post. */
export function SystemJobPostMenu({
    post,
    request,
    triggerClassName,
    showView = true,
}: {
    post: JobPostSummary;
    request: (kind: JobPostDialogKind) => void;
    triggerClassName?: string;
    /** Off on the job's own detail page. */
    showView?: boolean;
}) {
    const actions: SystemRowAction[] = showView
        ? [
              {
                  label: 'View details',
                  icon: Eye,
                  testId: `menu-view-job-${post.id}`,
                  onSelect: () => router.get(show(post.id).url),
              },
          ]
        : [];

    if (post.display_status === 'archived') {
        actions.push({
            label: 'Restore job post',
            icon: ArchiveRestore,
            testId: `menu-restore-job-${post.id}`,
            onSelect: () => request('restore'),
        });
    } else {
        const isActive = post.display_status === 'active';

        actions.push(
            {
                label: 'Edit job post',
                icon: Pencil,
                testId: `menu-edit-job-${post.id}`,
                onSelect: () => router.get(edit(post.id).url),
            },
            {
                label: isActive ? 'Close job post' : 'Reopen job post',
                icon: isActive ? CircleX : RotateCcw,
                testId: `button-toggle-status-${post.id}`,
                onSelect: () => request(isActive ? 'close' : 'reopen'),
            },
            {
                label: 'Archive job post',
                icon: Archive,
                testId: `button-archive-job-${post.id}`,
                destructive: true,
                hint: 'Archived posts stop taking applications',
                onSelect: () => request('archive'),
            },
        );
    }

    return (
        <SystemRowMenu
            label={`Actions for ${post.job_title}`}
            testId={`button-job-actions-${post.id}`}
            triggerClassName={triggerClassName}
            actions={actions}
        />
    );
}
