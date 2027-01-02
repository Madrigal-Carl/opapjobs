import { router, usePage } from '@inertiajs/react';
import { SystemRowMenu } from '@/components/system/system-row-menu';
import { Archive, CircleX, Eye, Pencil, RotateCcw } from 'lucide-react';
import { type RefObject, useRef, useState } from 'react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/system/confirm-dialog';
import { archive, edit, show, status } from '@/routes/dashboard/jobs';
import type { JobPostRow } from '@/types/job-post';

/** Closes or reopens a job post. Reopening after the closing date needs a new date first, set on the edit page. */
export function toggleJobPostStatus(
    post: Pick<JobPostRow, 'id' | 'display_status' | 'closing_date_passed'>,
) {
    if (post.display_status === 'closed' && post.closing_date_passed) {
        router.get(
            edit(post.id).url,
            {},
            {
                onSuccess: () =>
                    toast.info(
                        'Set a new closing date, then reopen the job post.',
                    ),
            },
        );

        return;
    }

    router.patch(status(post.id).url, {}, { preserveScroll: true });
}

/** View / Edit / Close or Reopen / Archive for one job post, with the archive confirmation. */
export function JobPostActionsMenu({
    post,
    triggerClassName,
    showView = true,
}: {
    post: Pick<
        JobPostRow,
        'id' | 'job_title' | 'display_status' | 'closing_date_passed'
    >;
    triggerClassName?: string;
    /** Off on the job's own detail page. */
    showView?: boolean;
}) {
    const { agencyUnavailable } = usePage().props;
    const [archiveOpen, setArchiveOpen] = useState(false);
    const trigger = useRef<HTMLButtonElement>(null);
    const isClosed = post.display_status === 'closed';
    const isArchived = post.display_status === 'archived';

    return (
        <>
            <SystemRowMenu
                label={`Actions for ${post.job_title}`}
                testId={`button-job-actions-${post.id}`}
                triggerClassName={triggerClassName}
                triggerRef={trigger}
                actions={[
                    ...(showView
                        ? [
                              {
                                  label: 'View details',
                                  icon: Eye,
                                  testId: `menu-view-job-${post.id}`,
                                  onSelect: () => router.get(show(post.id).url),
                              },
                          ]
                        : []),
                    ...(isArchived || agencyUnavailable
                        ? []
                        : [
                              {
                                  label: 'Edit job post',
                                  icon: Pencil,
                                  testId: `menu-edit-job-${post.id}`,
                                  onSelect: () => router.get(edit(post.id).url),
                              },
                              {
                                  label: isClosed
                                      ? 'Reopen job post'
                                      : 'Close job post',
                                  icon: isClosed ? RotateCcw : CircleX,
                                  testId: `button-toggle-status-${post.id}`,
                                  onSelect: () => toggleJobPostStatus(post),
                              },
                              {
                                  label: 'Archive job post',
                                  icon: Archive,
                                  testId: `button-archive-job-${post.id}`,
                                  destructive: true,
                                  hint: 'Archived posts stop taking applications',
                                  onSelect: () => setArchiveOpen(true),
                              },
                          ]),
                ]}
            />
            <ArchiveJobPostDialog
                post={post}
                open={archiveOpen}
                onOpenChange={setArchiveOpen}
                returnFocus={trigger}
            />
        </>
    );
}

export function ArchiveJobPostDialog({
    post,
    open,
    onOpenChange,
    returnFocus,
}: {
    post: Pick<JobPostRow, 'id' | 'job_title'>;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    returnFocus?: RefObject<HTMLButtonElement | null>;
}) {
    const [archiving, setArchiving] = useState(false);

    return (
        <ConfirmDialog
            open={open}
            onOpenChange={onOpenChange}
            title="Archive job post?"
            description={`Archive “${post.job_title}”? It will no longer accept applications or allow changes. Existing applications will be kept.`}
            confirmLabel="Archive job post"
            destructive
            busy={archiving}
            data-testid="dialog-archive-job"
            onCloseAutoFocus={(event) => {
                if (returnFocus?.current) {
                    event.preventDefault();
                    returnFocus.current.focus();
                }
            }}
            onConfirm={() => {
                if (archiving) {
                    return;
                }

                router.patch(
                    archive(post.id).url,
                    {},
                    {
                        preserveScroll: true,
                        onStart: () => setArchiving(true),
                        onSuccess: () => onOpenChange(false),
                        onFinish: () => setArchiving(false),
                    },
                );
            }}
        />
    );
}
