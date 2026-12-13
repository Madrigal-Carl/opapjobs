import { Head, Link, router } from '@inertiajs/react';
import {
    Archive,
    ArchiveRestore,
    BriefcaseBusiness,
    CalendarClock,
    CalendarX2,
    CircleCheck,
    CircleX,
    Clock,
    Eye,
    Pencil,
    RotateCcw,
    SearchX,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
    JobPostStatusBadge,
    PathwayBadge,
    PostingTypeBadge,
} from '@/components/dashboard/badges';
import { formatJobPostSalary } from '@/lib/job-post-salary';
import { DashboardEmptyState } from '@/components/dashboard/empty-state';
import { FilterChip } from '@/components/dashboard/filter-chip';
import { KpiCard, KpiGrid } from '@/components/system/system-kpi-card';
import { DashboardPage } from '@/components/dashboard/page';
import type { Column } from '@/components/dashboard/data-table';
import {
    DataTable,
    DataTableField,
    DataTableRefreshButton,
    DataTableSearch,
    DataTableSelect,
    DataTableToolbar,
} from '@/components/dashboard/data-table';
import { ConfirmDialog } from '@/components/system/confirm-dialog';
import { PageHeader } from '@/components/dashboard/page-header';
import type { SystemRowAction } from '@/components/system/system-row-menu';
import { SystemRowMenu } from '@/components/system/system-row-menu';
import { Button } from '@/components/ui/button';
import type { SystemState } from '@/data/system/store';
import {
    commitSystemChange,
    popAuditEntry,
    updateSystemState,
    useSystemState,
} from '@/data/system/store';
import {
    DISPLAY_STATUS_LABELS,
    jobPostDisplayStatus,
    reopeningNeedsNewDate,
    todayIso,
    visibleAgencies,
} from '@/data/system/selectors';
import type {
    AgencyRecord,
    AuditChange,
    JobPostRecord,
} from '@/data/system/types';
import type { JobPostDisplayStatus } from '@/types/job-post';
import type { Pathway } from '@/types/agency';
import { jobPostDialogCopy } from '@/data/system/job-post-dialog-copy';
import * as system from '@/routes/dashboard/system';
import {
    create as jobPostCreate,
    edit as jobPostEdit,
    show as jobPostShow,
} from '@/routes/dashboard/system/job-posts';
import { show as agencyShow } from '@/routes/dashboard/system/agencies';
import { pathwayLabel } from '@/data/system/helpers';
import { useResetPageOnChange, useUrlState } from '@/hooks/use-url-state';

/**
 * Job posts, every post on the platform in one list (§8.2).
 *
 * The one screen a superadmin lands on for this entity: search by title or
 * work location, status/Agency/pathway filters, a sort, and a
 * row menu offering only the reversible verbs. Detail and creation live on
 * their own routes (`/job-posts/{id}` and `/job-posts/new`) so they can be
 * linked to and reloaded; everything here is derived from the in-memory
 * store, so a browser refresh resets it.
 *
 * The stored status is only ever `pending | closed | archived` — `active`
 * and `expired` are derived from the closing date, so the operator always
 * sees the *display* status. The default "All statuses" filter lists every
 * post, archived included.
 */

const PER_PAGE = 10;

type StatusFilter = 'all' | JobPostDisplayStatus;
type PathwayFilter = 'all' | Pathway;
type SortKey = 'newest' | 'oldest' | 'closing' | 'title';

const RECRUITMENT_TYPE_LABELS = {
    joborder: 'Job order',
    manpooling: 'Manpooling',
};

const ACCENT: Record<
    JobPostDisplayStatus,
    'teal' | 'amber' | 'red' | 'neutral'
> = {
    active: 'teal',
    expired: 'amber',
    closed: 'red',
    archived: 'neutral',
};

const STATUS_OPTIONS = [
    { value: 'all', label: 'All statuses' },
    { value: 'active', label: 'Active' },
    { value: 'expired', label: 'Expired' },
    { value: 'closed', label: 'Closed' },
    { value: 'archived', label: 'Archived' },
];

const PATHWAY_OPTIONS = [
    { value: 'all', label: 'All pathways' },
    { value: 'landbased', label: 'Land-based' },
    { value: 'seabased', label: 'Sea-based' },
];

const SORT_OPTIONS = [
    { value: 'newest', label: 'Newest first' },
    { value: 'oldest', label: 'Oldest first' },
    { value: 'closing', label: 'Closing date' },
    { value: 'title', label: 'Title A–Z' },
];

const dateFormat = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
});

/** Formats an ISO date or timestamp as "Dec 31, 2026" without a TZ shift. */
function formatDate(value: string): string {
    return dateFormat.format(
        new Date(value.length === 10 ? `${value}T00:00:00.000Z` : value),
    );
}

/** Adds whole days to a `YYYY-MM-DD` string, staying in UTC. */
function addDays(iso: string, days: number): string {
    const date = new Date(`${iso}T00:00:00.000Z`);
    date.setUTCDate(date.getUTCDate() + days);

    return date.toISOString().slice(0, 10);
}

/**
 * An open post closing within the next seven days (inclusive). Only a
 * `pending` post can be "closing soon" — closed and archived posts are not
 * accepting applications whatever their date says.
 */
function isClosingSoon(post: JobPostRecord, today: string): boolean {
    return (
        post.status === 'pending' &&
        post.closingDate !== null &&
        post.closingDate >= today &&
        post.closingDate <= addDays(today, 7)
    );
}

function agencyOf(
    state: SystemState,
    post: JobPostRecord,
): AgencyRecord | undefined {
    return state.agencies.find((agency) => agency.id === post.agencyId);
}

/** Applications already submitted to one job post. */
function applicationsOn(state: SystemState, jobPostId: number): number {
    return state.applications.filter(
        (application) => application.jobPostId === jobPostId,
    ).length;
}

type PendingAction = {
    kind: 'close' | 'reopen' | 'archive' | 'restore';
    post: JobPostRecord;
};

/**
 * Applies a patch to one job post, writes its audit row, and offers Undo.
 *
 * Undo does not commit a second audit entry — it restores the record's own
 * field values (numbers, nulls and enums, never a string draft) and drops
 * the entry this call just wrote, so a change that was reversed within the
 * toast's window never appears to have happened.
 */
function mutateJobPost(
    post: JobPostRecord,
    options: {
        action: string;
        changes: AuditChange[];
        patch: Partial<JobPostRecord>;
        undo: Partial<JobPostRecord>;
        message: string;
    },
): void {
    commitSystemChange({
        action: options.action,
        subjectType: 'job_post',
        subjectId: post.id,
        subjectLabel: post.jobTitle,
        changes: options.changes,
        apply: (current) => ({
            ...current,
            jobPosts: current.jobPosts.map((entry) =>
                entry.id === post.id ? { ...entry, ...options.patch } : entry,
            ),
        }),
    });

    toast.success(options.message, {
        duration: 6000,
        action: {
            label: 'Undo',
            onClick: () => {
                updateSystemState((current) => ({
                    ...current,
                    jobPosts: current.jobPosts.map((entry) =>
                        entry.id === post.id
                            ? { ...entry, ...options.undo }
                            : entry,
                    ),
                }));
                popAuditEntry();
            },
        },
    });
}

export default function SystemJobPosts() {
    const state = useSystemState();
    const today = todayIso();

    const [q, setQ] = useUrlState('q', '');
    const [status, setStatus] = useUrlState<StatusFilter>('status', 'all');
    const [agency, setAgency] = useUrlState('agency', 'all');
    const [pathway, setPathway] = useUrlState<PathwayFilter>('pathway', 'all');
    const [sort, setSort] = useUrlState<SortKey>('sort', 'newest');
    const [page, setPage] = useUrlState('page', 1);
    const [pending, setPending] = useState<PendingAction | null>(null);

    useResetPageOnChange([q, status, agency, pathway, sort], setPage);

    const rows = useMemo(() => {
        const needle = q.trim().toLowerCase();

        const filtered = state.jobPosts.filter((post) => {
            const displayStatus = jobPostDisplayStatus(post, today);

            if (status !== 'all' && displayStatus !== status) {
                return false;
            }

            if (agency !== 'all' && String(post.agencyId) !== agency) {
                return false;
            }

            if (pathway !== 'all') {
                const own = state.agencies.find(
                    (entry) => entry.id === post.agencyId,
                );

                if (own === undefined || own.pathway !== pathway) {
                    return false;
                }
            }

            if (needle === '') {
                return true;
            }

            return [post.jobTitle, post.workLocation].some((value) =>
                value.toLowerCase().includes(needle),
            );
        });

        return [...filtered].sort((a, b) => {
            if (sort === 'oldest') {
                return a.createdAt.localeCompare(b.createdAt);
            }

            if (sort === 'title') {
                return a.jobTitle.localeCompare(b.jobTitle);
            }

            if (sort === 'closing') {
                const aDate = a.closingDate ?? '9999-12-31';
                const bDate = b.closingDate ?? '9999-12-31';

                return aDate.localeCompare(bDate);
            }

            return b.createdAt.localeCompare(a.createdAt);
        });
    }, [state, q, status, agency, pathway, sort, today]);

    const stats = useMemo(() => {
        const live = state.jobPosts.filter(
            (post) => jobPostDisplayStatus(post, today) !== 'archived',
        );

        return {
            total: live.length,
            active: live.filter(
                (post) => jobPostDisplayStatus(post, today) === 'active',
            ).length,
            closingSoon: live.filter((post) => isClosingSoon(post, today))
                .length,
            expired: live.filter(
                (post) => jobPostDisplayStatus(post, today) === 'expired',
            ).length,
        };
    }, [state, today]);

    const totalPages = Math.max(1, Math.ceil(rows.length / PER_PAGE));
    const pageRows = rows.slice((page - 1) * PER_PAGE, page * PER_PAGE);

    const isFiltered =
        q.trim() !== '' ||
        status !== 'all' ||
        agency !== 'all' ||
        pathway !== 'all';

    const resetFilters = () => {
        setQ('');
        setStatus('all');
        setAgency('all');
        setPathway('all');
        setPage(1);
    };

    function confirmPending() {
        if (!pending) {
            return;
        }

        const { post, kind } = pending;

        if (kind === 'close') {
            mutateJobPost(post, {
                action: 'close',
                changes: [{ field: 'Closed', from: false, to: true }],
                patch: { status: 'closed' },
                undo: { status: post.status },
                message: `“${post.jobTitle}” closed.`,
            });
        } else if (kind === 'reopen') {
            mutateJobPost(post, {
                action: 'reopen',
                changes: [{ field: 'Closed', from: true, to: false }],
                patch: { status: 'pending' },
                undo: { status: post.status },
                message: `“${post.jobTitle}” reopened.`,
            });
        } else if (kind === 'archive') {
            mutateJobPost(post, {
                action: 'archive',
                changes: [{ field: 'Archived', from: false, to: true }],
                patch: { status: 'archived' },
                undo: { status: post.status },
                message: `“${post.jobTitle}” archived.`,
            });
        } else {
            mutateJobPost(post, {
                action: 'restore',
                changes: [{ field: 'Archived', from: true, to: false }],
                patch: { status: 'pending' },
                undo: { status: post.status },
                message: `“${post.jobTitle}” restored.`,
            });
        }

        setPending(null);
    }

    function dialogCopy(action: PendingAction) {
        return jobPostDialogCopy(
            action.kind,
            action.post,
            applicationsOn(state, action.post.id),
            today,
        );
    }

    function rowMenu(post: JobPostRecord) {
        const displayStatus = jobPostDisplayStatus(post, today);
        const needsNewDate = reopeningNeedsNewDate(post, today);

        const actions: SystemRowAction[] = [
            {
                label: 'View details',
                icon: Eye,
                testId: 'menu-view-job-post',
                onSelect: () =>
                    router.get(jobPostShow({ jobPost: post.id }).url),
            },
            {
                label: 'Edit job post',
                icon: Pencil,
                testId: 'menu-edit-job-post',
                onSelect: () =>
                    router.get(jobPostEdit({ jobPost: post.id }).url),
            },
        ];

        if (displayStatus === 'archived') {
            actions.push({
                label: 'Restore job post',
                icon: ArchiveRestore,
                testId: 'menu-restore-job-post',
                onSelect: () => setPending({ kind: 'restore', post }),
            });

            return <SystemRowMenu actions={actions} />;
        }

        if (post.status === 'closed') {
            if (needsNewDate) {
                // Reopening with a past closing date is refused (§8.2) —
                // the way out is a new date, so open the edit page.
                actions.push({
                    label: 'Set new closing date',
                    icon: CalendarClock,
                    testId: 'menu-set-closing-date',
                    onSelect: () =>
                        router.get(jobPostEdit({ jobPost: post.id }).url),
                });
            } else {
                actions.push({
                    label: 'Reopen job post',
                    icon: RotateCcw,
                    testId: 'menu-reopen-job-post',
                    onSelect: () => setPending({ kind: 'reopen', post }),
                });
            }
        } else if (displayStatus === 'expired') {
            actions.push({
                label: 'Set new closing date',
                icon: CalendarClock,
                testId: 'menu-set-closing-date',
                onSelect: () =>
                    router.get(jobPostEdit({ jobPost: post.id }).url),
            });
        }

        if (post.status === 'pending') {
            actions.push({
                label: 'Close job post',
                icon: CircleX,
                testId: 'menu-close-job-post',
                onSelect: () => setPending({ kind: 'close', post }),
            });
        }

        actions.push({
            label: 'Archive job post',
            icon: Archive,
            destructive: true,
            hint: 'Archive hides it everywhere; nothing is erased',
            testId: 'menu-archive-job-post',
            onSelect: () => setPending({ kind: 'archive', post }),
        });

        return <SystemRowMenu actions={actions} />;
    }

    const columns: Column<JobPostRecord>[] = [
        {
            key: 'position',
            header: 'Position',
            width: '23%',
            cell: (post) => (
                <Link
                    href={jobPostShow({ jobPost: post.id })}
                    data-testid={`link-job-post-${post.id}`}
                    className="text-sm font-bold text-[#102A43]! hover:text-[#1F6F66]!"
                >
                    {post.jobTitle} — {post.workLocation}
                </Link>
            ),
        },
        {
            key: 'agency',
            header: 'Agency',
            width: '21%',
            cell: (post) => {
                const own = agencyOf(state, post);

                if (own === undefined) {
                    return (
                        <span className="text-sm text-[var(--slate)]">
                            Agency not found
                        </span>
                    );
                }

                return (
                    <div className="min-w-0">
                        <Link
                            href={agencyShow({ agency: own.id })}
                            data-testid={`link-agency-${post.id}`}
                            className="block truncate text-sm font-medium text-[var(--navy)] underline-offset-2 transition-colors hover:text-[var(--teal-ink)] hover:underline focus-visible:ring-2 focus-visible:ring-[var(--teal)]/40 focus-visible:outline-none motion-reduce:transition-none"
                        >
                            {own.agencyName}
                        </Link>
                        <span className="mt-1 flex items-center gap-1.5">
                            <PathwayBadge pathway={own.pathway} />
                        </span>
                    </div>
                );
            },
        },
        {
            key: 'job_order',
            header: 'Job order no.',
            width: '9%',
            // shortcut: demo job posts have no job order number yet; show it once Job posts reads the database.
            cell: () => <span className="text-[#5D7180]">—</span>,
        },
        {
            key: 'posted',
            header: 'Posted',
            width: '10%',
            className: 'text-[#5D7180]',
            cell: (post) => formatDate(post.createdAt),
        },
        {
            key: 'salary',
            header: 'Salary',
            width: '16%',
            cell: (post) => {
                const { amount, period } = formatJobPostSalary({
                    salary_currency: post.salaryCurrency,
                    monthly_salary_min:
                        post.monthlySalaryMin === null
                            ? null
                            : String(post.monthlySalaryMin),
                    monthly_salary_max:
                        post.monthlySalaryMax === null
                            ? null
                            : String(post.monthlySalaryMax),
                });

                return (
                    <>
                        <b>{amount}</b>
                        {period && (
                            <span className="text-xs text-[#5D7180]">
                                {' '}
                                / {period}
                            </span>
                        )}
                    </>
                );
            },
        },
        {
            key: 'type',
            header: 'Type',
            width: '10%',
            cell: (post) => (
                <PostingTypeBadge
                    postingType={post.recruitmentType}
                    labels={RECRUITMENT_TYPE_LABELS}
                />
            ),
        },
        {
            key: 'status',
            header: 'Status',
            width: '10%',
            cell: (post) => (
                <JobPostStatusBadge
                    status={jobPostDisplayStatus(post, today)}
                />
            ),
        },
    ];

    const copy = pending ? dialogCopy(pending) : null;
    const agencyFilterName =
        agency === 'all'
            ? null
            : (state.agencies.find((entry) => String(entry.id) === agency)
                  ?.agencyName ?? 'Unknown Agency');

    const agencyOptions = [
        { value: 'all', label: 'All Agencies' },
        ...visibleAgencies(state.agencies).map((entry) => ({
            value: String(entry.id),
            label: entry.agencyName,
        })),
    ];

    return (
        <>
            <Head title="Job posts" />

            <DashboardPage>
                <PageHeader
                    title="Job posts"
                    subtitle="Every job post on the platform, with its Agency, closing date and display status."
                    action={{
                        label: 'Add job post',
                        href: jobPostCreate(),
                        testId: 'button-job-post-add',
                    }}
                    data-testid="header-job-posts"
                />

                <KpiGrid>
                    <KpiCard
                        label="Job posts"
                        value={stats.total}
                        caption="Active, expired and closed"
                        icon={BriefcaseBusiness}
                        tone="blue"
                        data-testid="kpi-job-posts"
                    />
                    <KpiCard
                        label="Active"
                        value={stats.active}
                        caption="Accepting applications"
                        icon={CircleCheck}
                        tone="emerald"
                        data-testid="kpi-job-posts-active"
                    />
                    <KpiCard
                        label="Closing soon"
                        value={stats.closingSoon}
                        caption="Closing within 7 days"
                        icon={Clock}
                        tone="amber"
                        data-testid="kpi-job-posts-closing-soon"
                    />
                    <KpiCard
                        label="Expired"
                        value={stats.expired}
                        caption="Past the closing date"
                        icon={CalendarX2}
                        tone="red"
                        data-testid="kpi-job-posts-expired"
                    />
                </KpiGrid>

                {isFiltered && (
                    <div className="flex flex-wrap items-center gap-2">
                        {q.trim() !== '' && (
                            <FilterChip
                                label="Search"
                                value={q.trim()}
                                onRemove={() => setQ('')}
                                testId="chip-search"
                            />
                        )}
                        {status !== 'all' && (
                            <FilterChip
                                label="Status"
                                value={DISPLAY_STATUS_LABELS[status]}
                                onRemove={() => setStatus('all')}
                                testId="chip-status"
                            />
                        )}
                        {agency !== 'all' && agencyFilterName !== null && (
                            <FilterChip
                                label="Agency"
                                value={agencyFilterName}
                                onRemove={() => setAgency('all')}
                                testId="chip-agency"
                            />
                        )}
                        {pathway !== 'all' && (
                            <FilterChip
                                label="Pathway"
                                value={pathwayLabel(pathway)}
                                onRemove={() => setPathway('all')}
                                testId="chip-pathway"
                            />
                        )}
                        <Button
                            variant="link"
                            size="sm"
                            onClick={resetFilters}
                            data-testid="button-clear-filters"
                        >
                            Clear all
                        </Button>
                    </div>
                )}

                <DataTable<JobPostRecord>
                    columns={columns}
                    data={pageRows}
                    getRowId={(post) => String(post.id)}
                    getRowTestId={(post) => `row-job-post-${post.id}`}
                    getRowAccent={(post) =>
                        ACCENT[jobPostDisplayStatus(post, today)]
                    }
                    // shortcut: demo job posts have no job order number, so this searches by title; switch to the number once Job posts reads the database.
                    onRowClick={(post) =>
                        router.get(
                            system.applications({ query: { q: post.jobTitle } })
                                .url,
                        )
                    }
                    renderRowActions={rowMenu}
                    toolbar={
                        <DataTableToolbar data-testid="job-posts-table-toolbar">
                            <DataTableField
                                label="Search"
                                htmlFor="filter-job-post-search"
                                className="flex-[2_1_300px]"
                            >
                                <DataTableSearch
                                    id="filter-job-post-search"
                                    value={q}
                                    onChange={setQ}
                                    placeholder="Search job posts by title or location…"
                                    className="w-full"
                                    data-testid="input-search-job-posts"
                                />
                            </DataTableField>
                            <DataTableField
                                label="Status"
                                htmlFor="filter-job-post-status"
                            >
                                <DataTableSelect<StatusFilter>
                                    id="filter-job-post-status"
                                    value={status}
                                    onValueChange={setStatus}
                                    options={STATUS_OPTIONS}
                                    ariaLabel="Filter by status"
                                    data-testid="select-job-post-status"
                                />
                            </DataTableField>
                            <DataTableField
                                label="Agency"
                                htmlFor="filter-job-post-agency"
                            >
                                <DataTableSelect<string>
                                    id="filter-job-post-agency"
                                    value={agency}
                                    onValueChange={setAgency}
                                    options={agencyOptions}
                                    ariaLabel="Filter by Agency"
                                    data-testid="select-job-post-agency"
                                />
                            </DataTableField>
                            <DataTableField
                                label="Pathway"
                                htmlFor="filter-job-post-pathway"
                            >
                                <DataTableSelect<PathwayFilter>
                                    id="filter-job-post-pathway"
                                    value={pathway}
                                    onValueChange={setPathway}
                                    options={PATHWAY_OPTIONS}
                                    ariaLabel="Filter by pathway"
                                    data-testid="select-job-post-pathway"
                                />
                            </DataTableField>
                            <DataTableField
                                label="Sort by"
                                htmlFor="filter-job-post-sort"
                            >
                                <DataTableSelect<SortKey>
                                    id="filter-job-post-sort"
                                    value={sort}
                                    onValueChange={setSort}
                                    options={SORT_OPTIONS}
                                    ariaLabel="Sort job posts"
                                    data-testid="select-job-post-sort"
                                />
                            </DataTableField>
                            <DataTableRefreshButton
                                onClick={resetFilters}
                                data-testid="button-refresh-job-posts"
                            />
                        </DataTableToolbar>
                    }
                    pagination={{
                        page,
                        totalPages,
                        onPageChange: setPage,
                        alwaysShow: true,
                        label: 'Job posts pagination',
                        testIdPrefix: 'job-posts-pagination',
                    }}
                    emptyState={
                        <DashboardEmptyState
                            icon={isFiltered ? SearchX : BriefcaseBusiness}
                            title={
                                isFiltered
                                    ? 'No job posts match your filters'
                                    : 'No job posts yet'
                            }
                            message={
                                isFiltered
                                    ? 'Try a different title, Agency, pathway or status.'
                                    : 'Add the first job post to start accepting applications.'
                            }
                            onReset={isFiltered ? resetFilters : undefined}
                        />
                    }
                    data-testid="table-job-posts"
                />
            </DashboardPage>

            {copy && (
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
                    onConfirm={confirmPending}
                />
            )}
        </>
    );
}

SystemJobPosts.layout = {
    breadcrumbs: [
        {
            title: 'Job posts',
            href: system.jobPosts(),
        },
    ],
};
