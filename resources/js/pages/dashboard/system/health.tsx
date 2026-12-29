import { Head, router } from '@inertiajs/react';
import {
    CircleCheck,
    RefreshCw,
    RotateCcw,
    Trash2,
    TriangleAlert,
} from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import type { StatusPillTone } from '@/components/dashboard/badges';
import { StatusPill } from '@/components/dashboard/badges';
import type { Column } from '@/components/dashboard/data-table';
import { DataTable } from '@/components/dashboard/data-table';
import { DetailCard } from '@/components/dashboard/detail-card';
import { DashboardEmptyState } from '@/components/dashboard/empty-state';
import { DashboardPage } from '@/components/dashboard/page';
import { PageHeader } from '@/components/dashboard/page-header';
import { ConfirmDialog } from '@/components/system/confirm-dialog';
import { SiteNoticeCard } from '@/components/system/site-notice-card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import * as system from '@/routes/dashboard/system';
import { destroy, retry } from '@/routes/dashboard/system/health';
import type { Paginated } from '@/types/pagination';
import type {
    FailedJobRow,
    HealthStatus,
    SystemHealth as Health,
} from '@/types/system-health';

/** System health: is the platform running, and which emails or jobs failed. */

const STATUS: Record<HealthStatus, { label: string; tone: StatusPillTone }> = {
    ok: { label: 'OK', tone: 'success' },
    attention: { label: 'Needs attention', tone: 'danger' },
    not_set_up: { label: 'Not set up', tone: 'neutral' },
    no_record: { label: 'No record yet', tone: 'neutral' },
};

const manilaTime = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Manila',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
});

function OverallStatus({ health }: { health?: Health }) {
    const problems = health?.checks.filter(
        (check) => check.status === 'attention',
    ).length;
    const Icon = problems ? TriangleAlert : CircleCheck;

    return (
        <div role="status" data-testid="health-overall">
            {problems === undefined ? (
                <Skeleton className="h-14 rounded-xl">
                    <span className="sr-only">Checking the platform</span>
                </Skeleton>
            ) : (
                <p
                    className={cn(
                        'm-0 flex min-h-14 items-center gap-3 rounded-xl border px-4 py-3 text-base font-semibold',
                        problems
                            ? 'border-[#F4C7C3] bg-[#FEF3F2] text-[#7A271A]'
                            : 'border-[#BFE3CF] bg-[#E2F3EA] text-[#1F5C3D]',
                    )}
                >
                    <Icon className="size-5 shrink-0" aria-hidden="true" />
                    {problems === 0
                        ? 'Everything that is set up is running.'
                        : problems === 1
                          ? '1 thing needs attention.'
                          : `${problems} things need attention.`}
                </p>
            )}
        </div>
    );
}

/** One check or task: its name and status, then what it means. */
function StatusRow({
    name,
    status,
    message,
    note,
    testId,
}: {
    name: string;
    status: HealthStatus;
    message: string;
    note?: string;
    testId: string;
}) {
    return (
        <li className="flex flex-col gap-1 px-5 py-4" data-testid={testId}>
            <span className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-base font-bold text-[#102A43]">
                    {name}
                </span>
                <StatusPill
                    tone={STATUS[status].tone}
                    dot
                    className="text-[13px]"
                >
                    {STATUS[status].label}
                </StatusPill>
            </span>
            <span className="text-[15px] leading-normal text-[#3E5466]">
                {message}
            </span>
            {note && <span className="text-[15px] text-[#5D7180]">{note}</span>}
        </li>
    );
}

function RowsSkeleton() {
    return (
        <div className="flex flex-col gap-5 p-5" aria-hidden="true">
            {Array.from({ length: 5 }).map((_, index) => (
                <div key={index} className="flex flex-col gap-2">
                    <Skeleton className="h-5 w-1/3" />
                    <Skeleton className="h-4 w-3/4" />
                </div>
            ))}
        </div>
    );
}

export default function SystemHealth({
    health,
    failedJobs,
}: {
    health?: Health;
    /** Undefined while loading; null when the list could not be read. */
    failedJobs?: Paginated<FailedJobRow> | null;
}) {
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [pending, setPending] = useState<{
        kind: 'retry' | 'delete';
        job: FailedJobRow;
    } | null>(null);

    function reload(only: string[], page?: number) {
        router.reload({
            only,
            data: page ? { page } : {},
            onStart: () => setLoading(true),
            onFinish: () => setLoading(false),
        });
    }

    function confirmPending() {
        if (!pending) {
            return;
        }

        router.visit(
            pending.kind === 'retry'
                ? retry(pending.job.uuid)
                : destroy(pending.job.uuid),
            {
                preserveScroll: true,
                preserveState: true,
                onStart: () => setSaving(true),
                onFinish: () => setSaving(false),
                onSuccess: () => setPending(null),
                onError: (errors) => {
                    setPending(null);

                    // Other errors already come with their own message.
                    if (errors.job) {
                        toast.error(errors.job);
                    }
                },
            },
        );
    }

    const columns: Column<FailedJobRow>[] = [
        {
            key: 'job',
            header: 'Job',
            width: '24%',
            cell: (row) => (
                <span className="text-[15px] font-bold text-[var(--navy)]">
                    {row.job}
                </span>
            ),
        },
        {
            key: 'error',
            header: 'What went wrong',
            width: '34%',
            cell: (row) => (
                <span className="text-[15px] break-words text-[var(--ink)]">
                    {row.error}
                </span>
            ),
        },
        {
            key: 'failed_at',
            header: 'Failed (Manila time)',
            width: '20%',
            cell: (row) => (
                <span className="text-[15px]">
                    {manilaTime.format(new Date(row.failed_at))}
                </span>
            ),
        },
        {
            key: 'actions',
            header: 'Actions',
            width: '22%',
            cell: (row) => (
                <span className="flex gap-2">
                    <Button
                        type="button"
                        variant="secondary"
                        size="md"
                        onClick={() => setPending({ kind: 'retry', job: row })}
                        aria-label={`Retry ${row.job}`}
                        data-testid={`button-retry-${row.uuid}`}
                    >
                        <RotateCcw aria-hidden="true" />
                        Retry
                    </Button>
                    <Button
                        type="button"
                        variant="secondary"
                        size="md"
                        className="text-[#B42318]"
                        onClick={() => setPending({ kind: 'delete', job: row })}
                        aria-label={`Delete ${row.job}`}
                        data-testid={`button-delete-${row.uuid}`}
                    >
                        <Trash2 aria-hidden="true" />
                        Delete
                    </Button>
                </span>
            ),
        },
    ];

    return (
        <>
            <Head title="System health" />

            <DashboardPage>
                <PageHeader
                    title="System health"
                    subtitle="See if the platform is running, fix emails that failed, and warn people about planned work."
                    data-testid="header-health"
                    actions={
                        <Button
                            type="button"
                            variant="secondary"
                            size="md"
                            loading={loading}
                            onClick={() => reload(['health', 'failedJobs'])}
                            data-testid="button-refresh-health"
                        >
                            {!loading && <RefreshCw aria-hidden="true" />}
                            Refresh
                        </Button>
                    }
                />

                <OverallStatus health={health} />

                <div className="grid items-start gap-6 lg:grid-cols-2">
                    <DetailCard title="Checks">
                        {health ? (
                            <ul className="m-0 list-none divide-y divide-[#EEF2F4] p-0">
                                {health.checks.map((check) => (
                                    <StatusRow
                                        key={check.key}
                                        name={check.label}
                                        status={check.status}
                                        message={check.message}
                                        testId={`check-${check.key}`}
                                    />
                                ))}
                            </ul>
                        ) : (
                            <RowsSkeleton />
                        )}
                    </DetailCard>

                    <DetailCard
                        title="Scheduled tasks"
                        subtitle="Times are in Manila time."
                    >
                        {health ? (
                            <ul className="m-0 list-none divide-y divide-[#EEF2F4] p-0">
                                {health.tasks.map((task) => (
                                    <StatusRow
                                        key={task.name}
                                        name={task.name}
                                        status={task.status}
                                        message={`${task.purpose}.`}
                                        note={
                                            task.last_ran_at
                                                ? `${task.message} Last run: ${manilaTime.format(new Date(task.last_ran_at))}.`
                                                : undefined
                                        }
                                        testId={`task-${task.name}`}
                                    />
                                ))}
                            </ul>
                        ) : (
                            <RowsSkeleton />
                        )}
                    </DetailCard>
                </div>

                <SiteNoticeCard />

                <section className="flex flex-col gap-3">
                    <h2 className="font-serif text-lg font-bold text-[#102A43]">
                        Failed jobs
                        {failedJobs ? ` (${failedJobs.meta.total})` : ''}
                    </h2>
                    <DataTable<FailedJobRow>
                        columns={columns}
                        data={failedJobs?.data ?? []}
                        loading={loading || failedJobs === undefined}
                        getRowId={(row) => row.uuid}
                        getRowTestId={(row) => `row-failed-job-${row.uuid}`}
                        getRowAccent={() => 'red'}
                        pagination={{
                            page: failedJobs?.meta.current_page ?? 1,
                            totalPages: failedJobs?.meta.last_page ?? 1,
                            onPageChange: (page) =>
                                reload(['failedJobs'], page),
                            label: 'Failed jobs pagination',
                            testIdPrefix: 'failed-jobs-pagination',
                        }}
                        emptyState={
                            <DashboardEmptyState
                                icon={
                                    failedJobs === null
                                        ? TriangleAlert
                                        : CircleCheck
                                }
                                title={
                                    failedJobs === null
                                        ? 'The list could not be loaded'
                                        : 'No failed jobs'
                                }
                                message={
                                    failedJobs === null
                                        ? 'Press Refresh to try again.'
                                        : 'Emails and jobs that fail will appear here.'
                                }
                            />
                        }
                        data-testid="table-failed-jobs"
                    />
                </section>
            </DashboardPage>

            {pending && (
                <ConfirmDialog
                    open
                    onOpenChange={(open) => {
                        if (!open) {
                            setPending(null);
                        }
                    }}
                    title={
                        pending.kind === 'retry'
                            ? 'Retry this job?'
                            : 'Delete this failed job?'
                    }
                    description={pending.job.job}
                    consequences={
                        pending.kind === 'retry'
                            ? [
                                  'It goes back in the queue and runs again soon.',
                                  'If it fails again, it comes back to this list.',
                              ]
                            : [
                                  'It will not run, so its email is never sent.',
                                  'You can’t undo this.',
                              ]
                    }
                    confirmLabel={pending.kind === 'retry' ? 'Retry' : 'Delete'}
                    destructive={pending.kind === 'delete'}
                    icon={pending.kind === 'retry' ? RotateCcw : Trash2}
                    busy={saving}
                    data-testid={`confirm-${pending.kind}-job`}
                    onConfirm={confirmPending}
                />
            )}
        </>
    );
}

SystemHealth.layout = {
    breadcrumbs: [
        {
            title: 'System health',
            href: system.health(),
        },
    ],
};
