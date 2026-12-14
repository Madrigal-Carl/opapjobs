import { Head, Link, router } from '@inertiajs/react';
import {
    Archive,
    ArchiveRestore,
    BriefcaseBusiness,
    CalendarClock,
    CalendarX2,
    CircleCheck,
    CircleX,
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
import {
    DISPLAY_STATUS_LABELS,
    reopeningNeedsNewDate,
    todayIso,
} from '@/data/system/selectors';
import type { JobPostDisplayStatus } from '@/types/job-post';
import type { Pathway } from '@/types/agency';
import { jobPostDialogCopy } from '@/data/system/job-post-dialog-copy';
import * as system from '@/routes/dashboard/system';
import {
    create as jobPostCreate,
    edit as jobPostEdit,
    show as jobPostShow,
    status as jobPostStatus,
} from '@/routes/dashboard/system/job-posts';
import { show as agencyShow } from '@/routes/dashboard/system/agencies';
import { pathwayLabel } from '@/data/system/helpers';
import { useServerTable } from '@/hooks/use-server-table';
import type { Paginated } from '@/types/pagination';
import type {
    SystemJobPostFilters,
    SystemJobPostKpis,
    SystemJobPostRow,
} from '@/types/system-job-post';

/**
 * Job posts, every post on the platform in one list (§8.2).
 *
 * The one screen a superadmin lands on for this entity: search by title or
 * work location, status/Agency/pathway filters, a sort, and a
 * row menu offering only the reversible verbs. Detail and creation live on
 * their own routes (`/job-posts/{id}` and `/job-posts/new`) so they can be
 * linked to and reloaded. Filters, sort and page live in the URL and the
 * server does the filtering (`SystemJobPostController::index`).
 *
 * The stored status is only ever `pending | closed | archived` — `active`
 * and `expired` are derived from the closing date, so the operator always
 * sees the *display* status. The default "All statuses" filter lists every
 * post, archived included.
 */

type StatusFilter = 'all' | JobPostDisplayStatus;
type PathwayFilter = 'all' | Pathway;
type SortKey = SystemJobPostFilters['sort'];
type Filters = {
    q: string | null;
    status: StatusFilter;
    agency: number | null;
    pathway: Pathway | null;
    sort: SortKey;
};

const DEFAULT_FILTERS: Filters = {
    q: null,
    status: 'all',
    agency: null,
    pathway: null,
    sort: 'newest',
};
const TABLE_PROPS = ['posts', 'filters'];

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

type PendingAction = {
    kind: 'close' | 'reopen' | 'archive' | 'restore';
    post: SystemJobPostRow;
};

/** The two fields the shared dialog wording and date check read. */
function dialogPost(post: SystemJobPostRow) {
    return { jobTitle: post.job_title, closingDate: post.closing_date };
}

const PAST_TENSE: Record<PendingAction['kind'], string> = {
    close: 'closed',
    reopen: 'reopened',
    archive: 'archived',
    restore: 'restored',
};

export default function SystemJobPosts({
    posts,
    filters,
    agencies,
    kpis,
}: {
    posts: Paginated<SystemJobPostRow>;
    filters: Partial<SystemJobPostFilters>;
    agencies: { id: number; name: string }[];
    kpis?: SystemJobPostKpis;
}) {
    const today = todayIso();
    const [pending, setPending] = useState<PendingAction | null>(null);
    const [saving, setSaving] = useState(false);

    // Stable identity: the table re-syncs whenever this object changes.
    const serverFilters = useMemo<Filters>(
        () => ({
            q: filters.q ?? null,
            status: filters.status ?? 'all',
            agency: filters.agency ?? null,
            pathway: filters.pathway ?? null,
            sort: filters.sort ?? 'newest',
        }),
        [filters],
    );

    const table = useServerTable<Filters>({
        url: system.jobPosts().url,
        filters: serverFilters,
        page: posts.meta?.current_page ?? 1,
        defaults: DEFAULT_FILTERS,
        only: TABLE_PROPS,
    });

    const q = table.values.q ?? '';
    const status = table.values.status;
    const agency = table.values.agency;
    const pathway: PathwayFilter = table.values.pathway ?? 'all';
    const sort = table.values.sort;

    const isFiltered =
        q.trim() !== '' ||
        status !== 'all' ||
        agency !== null ||
        pathway !== 'all';

    const resetFilters = () => {
        table.reset();
    };

    function confirmPending() {
        if (!pending) {
            return;
        }

        const { post, kind } = pending;

        router.post(
            jobPostStatus({ jobPost: post.id }).url,
            { action: kind },
            {
                preserveScroll: true,
                onStart: () => setSaving(true),
                onFinish: () => setSaving(false),
                onSuccess: () => setPending(null),
                onError: (errors) =>
                    toast.error(
                        errors.closing_date ??
                            errors.action ??
                            `“${post.job_title}” wasn’t ${PAST_TENSE[kind]}. Try again.`,
                    ),
            },
        );
    }

    function rowMenu(post: SystemJobPostRow) {
        const displayStatus = post.display_status;
        const needsNewDate = reopeningNeedsNewDate(dialogPost(post), today);

        const actions: SystemRowAction[] = [
            {
                label: 'View details',
                icon: Eye,
                testId: 'menu-view-job-post',
                onSelect: () =>
                    router.get(jobPostShow({ jobPost: post.id }).url),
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

        actions.push({
            label: 'Edit job post',
            icon: Pencil,
            testId: 'menu-edit-job-post',
            onSelect: () => router.get(jobPostEdit({ jobPost: post.id }).url),
        });

        if (needsNewDate && displayStatus !== 'active') {
            // Reopening with a past closing date is refused, so the way out is a new date on the edit page.
            actions.push({
                label: 'Set new closing date',
                icon: CalendarClock,
                testId: 'menu-set-closing-date',
                onSelect: () =>
                    router.get(jobPostEdit({ jobPost: post.id }).url),
            });
        } else if (post.status === 'closed') {
            actions.push({
                label: 'Reopen job post',
                icon: RotateCcw,
                testId: 'menu-reopen-job-post',
                onSelect: () => setPending({ kind: 'reopen', post }),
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

    const columns: Column<SystemJobPostRow>[] = [
        {
            key: 'position',
            header: 'Position',
            width: '23%',
            cell: (post) => (
                <Link
                    href={jobPostShow({ jobPost: post.id })}
                    data-testid={`link-job-post-${post.id}`}
                    title={post.job_title}
                    className="block max-w-[20rem] truncate text-sm font-bold text-[#102A43]! hover:text-[#1F6F66]!"
                >
                    {post.job_title}
                </Link>
            ),
        },
        {
            key: 'agency',
            header: 'Agency',
            width: '21%',
            cell: (post) => {
                const own = post.agency;

                if (own === null) {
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
                            {own.name}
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
            cell: (post) =>
                post.job_order_number ?? (
                    <span className="text-[#5D7180]">—</span>
                ),
        },
        {
            key: 'posted',
            header: 'Posted',
            width: '10%',
            className: 'text-[#5D7180]',
            cell: (post) => formatDate(post.created_at),
        },
        {
            key: 'salary',
            header: 'Salary',
            width: '16%',
            cell: (post) => {
                const { amount, period } = formatJobPostSalary(post);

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
                    postingType={post.recruitment_type}
                    labels={RECRUITMENT_TYPE_LABELS}
                />
            ),
        },
        {
            key: 'status',
            header: 'Status',
            width: '10%',
            cell: (post) => <JobPostStatusBadge status={post.display_status} />,
        },
    ];

    const copy = pending
        ? jobPostDialogCopy(
              pending.kind,
              dialogPost(pending.post),
              pending.post.applications_count,
              today,
          )
        : null;
    const agencyFilterName =
        agency === null
            ? null
            : (agencies.find((entry) => entry.id === agency)?.name ??
              'Unknown Agency');

    const agencyOptions = [
        { value: 'all', label: 'All Agencies' },
        ...agencies.map((entry) => ({
            value: String(entry.id),
            label: entry.name,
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
                        value={kpis ? kpis.total - kpis.archived : 0}
                        loading={!kpis}
                        caption="Active, expired and closed"
                        icon={BriefcaseBusiness}
                        tone="blue"
                        data-testid="kpi-job-posts"
                    />
                    <KpiCard
                        label="Active"
                        value={kpis?.active ?? 0}
                        loading={!kpis}
                        caption="Accepting applications"
                        icon={CircleCheck}
                        tone="emerald"
                        data-testid="kpi-job-posts-active"
                    />
                    <KpiCard
                        label="Expired"
                        value={kpis?.expired ?? 0}
                        loading={!kpis}
                        caption="Past the closing date"
                        icon={CalendarX2}
                        tone="amber"
                        data-testid="kpi-job-posts-expired"
                    />
                    <KpiCard
                        label="Closed"
                        value={kpis?.closed ?? 0}
                        loading={!kpis}
                        caption="No longer taking applications"
                        icon={CircleX}
                        tone="red"
                        data-testid="kpi-job-posts-closed"
                    />
                </KpiGrid>

                {isFiltered && (
                    <div className="flex flex-wrap items-center gap-2">
                        {q.trim() !== '' && (
                            <FilterChip
                                label="Search"
                                value={q.trim()}
                                onRemove={() => table.setFilter('q', null)}
                                testId="chip-search"
                            />
                        )}
                        {status !== 'all' && (
                            <FilterChip
                                label="Status"
                                value={DISPLAY_STATUS_LABELS[status]}
                                onRemove={() =>
                                    table.setFilter('status', 'all')
                                }
                                testId="chip-status"
                            />
                        )}
                        {agency !== null && agencyFilterName !== null && (
                            <FilterChip
                                label="Agency"
                                value={agencyFilterName}
                                onRemove={() => table.setFilter('agency', null)}
                                testId="chip-agency"
                            />
                        )}
                        {pathway !== 'all' && (
                            <FilterChip
                                label="Pathway"
                                value={pathwayLabel(pathway)}
                                onRemove={() =>
                                    table.setFilter('pathway', null)
                                }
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

                <DataTable<SystemJobPostRow>
                    columns={columns}
                    data={posts.data}
                    loading={table.loading}
                    getRowId={(post) => String(post.id)}
                    getRowTestId={(post) => `row-job-post-${post.id}`}
                    getRowAccent={(post) => ACCENT[post.display_status]}
                    // shortcut: superadmin Applications still runs on demo data, so this search finds nothing real until it is connected.
                    onRowClick={(post) =>
                        router.get(
                            system.applications({
                                query: {
                                    q: post.job_order_number ?? post.job_title,
                                },
                            }).url,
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
                                    onChange={(value) =>
                                        table.setFilter('q', value || null)
                                    }
                                    placeholder="Search by title, job order number or agency…"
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
                                    onValueChange={(value) =>
                                        table.setFilter('status', value)
                                    }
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
                                    value={
                                        agency === null ? 'all' : String(agency)
                                    }
                                    onValueChange={(value) =>
                                        table.setFilter(
                                            'agency',
                                            value === 'all'
                                                ? null
                                                : Number(value),
                                        )
                                    }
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
                                    onValueChange={(value) =>
                                        table.setFilter(
                                            'pathway',
                                            value === 'all' ? null : value,
                                        )
                                    }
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
                                    onValueChange={(value) =>
                                        table.setFilter('sort', value)
                                    }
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
                        page: table.page,
                        totalPages: posts.meta?.last_page ?? 1,
                        onPageChange: (next) => table.setPage(next),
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
                    busy={saving}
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
