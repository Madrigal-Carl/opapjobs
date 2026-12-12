import { Link, router } from '@inertiajs/react';
import {
    Archive,
    CircleX,
    Eye,
    MoreHorizontal,
    Pencil,
    RotateCcw,
} from 'lucide-react';
import { type RefObject, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { archive, edit, show, status } from '@/routes/dashboard/jobs';
import type { JobPostRow } from '@/types/job-post';

/** View / Update / Close or Open / Archive for one job post, with the archive confirmation. */
export function JobPostActionsMenu({
    post,
    triggerClassName,
    showView = true,
}: {
    post: Pick<JobPostRow, 'id' | 'job_title' | 'display_status'>;
    triggerClassName?: string;
    /** Off on the job's own detail page. */
    showView?: boolean;
}) {
    const [archiveOpen, setArchiveOpen] = useState(false);
    const trigger = useRef<HTMLButtonElement>(null);
    const isClosed = post.display_status === 'closed';
    const isArchived = post.display_status === 'archived';

    return (
        <>
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <Button
                        ref={trigger}
                        variant="ghost"
                        size="icon"
                        className={cn(
                            'size-9 text-[#5D7180]',
                            triggerClassName,
                        )}
                        aria-label={`Actions for ${post.job_title}`}
                        data-testid={`button-job-actions-${post.id}`}
                    >
                        <MoreHorizontal
                            className="size-[18px]"
                            aria-hidden="true"
                        />
                    </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                    {showView && (
                        <DropdownMenuItem asChild>
                            <Link
                                href={show(post.id)}
                                data-testid={`menu-view-job-${post.id}`}
                            >
                                <Eye className="size-4" aria-hidden="true" />
                                View
                            </Link>
                        </DropdownMenuItem>
                    )}
                    <DropdownMenuItem asChild>
                        <Link href={edit(post.id)}>
                            <Pencil className="size-4" aria-hidden="true" />
                            Update
                        </Link>
                    </DropdownMenuItem>
                    {!isArchived && (
                        <DropdownMenuItem
                            onSelect={() =>
                                router.patch(
                                    status(post.id).url,
                                    {},
                                    { preserveScroll: true },
                                )
                            }
                            data-testid={`button-toggle-status-${post.id}`}
                        >
                            {isClosed ? (
                                <RotateCcw
                                    className="size-4"
                                    aria-hidden="true"
                                />
                            ) : (
                                <CircleX
                                    className="size-4"
                                    aria-hidden="true"
                                />
                            )}
                            {isClosed ? 'Open' : 'Close'}
                        </DropdownMenuItem>
                    )}
                    {!isArchived && (
                        <DropdownMenuItem
                            onSelect={() => setArchiveOpen(true)}
                            data-testid={`button-archive-job-${post.id}`}
                        >
                            <Archive className="size-4" aria-hidden="true" />
                            Archive
                        </DropdownMenuItem>
                    )}
                </DropdownMenuContent>
            </DropdownMenu>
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
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent
                onCloseAutoFocus={(event) => {
                    if (returnFocus?.current) {
                        event.preventDefault();
                        returnFocus.current.focus();
                    }
                }}
            >
                <DialogHeader>
                    <DialogTitle>Archive job post?</DialogTitle>
                    <DialogDescription>
                        Archive “{post.job_title}”? It will no longer accept
                        applications or allow changes. Existing applications
                        will be kept.
                    </DialogDescription>
                </DialogHeader>
                <DialogFooter>
                    <Button
                        variant="secondary"
                        onClick={() => onOpenChange(false)}
                    >
                        Cancel
                    </Button>
                    <Button
                        variant="destructive"
                        loading={archiving}
                        onClick={() => {
                            if (archiving) return;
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
                    >
                        Archive
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
