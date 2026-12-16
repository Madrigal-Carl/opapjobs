import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    BadgeCheck,
    BriefcaseBusiness,
    ClipboardList,
    Plus,
    SearchX,
    Users,
} from 'lucide-react';
import {
    JobPostStatusBadge,
    PostingTypeBadge,
} from '@/components/dashboard/badges';
import {
    DataTable,
    DataTableField,
    DataTableRefreshButton,
    DataTableSearch,
    DataTableSelect,
    DataTableToolbar,
    type Column,
} from '@/components/dashboard/data-table';
import { DashboardEmptyState } from '@/components/dashboard/empty-state';
import { JobPostActionsMenu } from '@/components/dashboard/job-post-actions';
import { KpiCard, KpiGrid } from '@/components/dashboard/kpi-card';
import { DashboardPage } from '@/components/dashboard/page';
import { PageHeader } from '@/components/dashboard/page-header';
import InputError from '@/components/input-error';
import { useServerTable } from '@/hooks/use-server-table';
import { formatJobPostSalary } from '@/lib/job-post-salary';
import { applications, jobs } from '@/routes/dashboard';
import { create as jobsCreate, show as jobShow } from '@/routes/dashboard/jobs';
import type { PostingType } from '@/types/job';
import type {
    JobPostDisplayStatus,
    JobPostIndexFilters,
    JobPostKpis,
    JobPostRow,
} from '@/types/job-post';
import type { Paginated } from '@/types/pagination';

const DEFAULT_FILTERS: JobPostIndexFilters = {
    q: null,
    status: null,
    recruitment_type: null,
    sort: 'newest',
    per_page: 10,
};
const TABLE_PROPS = ['jobPosts', 'filters'];

const SORT_OPTIONS = [
    { value: 'newest', label: 'Newest' },
    { value: 'oldest', label: 'Oldest' },
    { value: 'expiring', label: 'Expiring soon' },
    { value: 'applicants', label: 'Most applicants' },
    { value: 'salary', label: 'Salary: high to low' },
];

const RECRUITMENT_TYPE_OPTIONS = [
    { value: 'all', label: 'All' },
    { value: 'joborder', label: 'Job order' },
    { value: 'manpooling', label: 'Manpooling' },
];

const STATUS_OPTIONS = [
    { value: 'all', label: 'All status' },
    { value: 'active', label: 'Active' },
    { value: 'expired', label: 'Expired' },
    { value: 'closed', label: 'Closed' },
    { value: 'archived', label: 'Archived' },
];

const RECRUITMENT_TYPE_LABELS: Record<PostingType, string> = {
    joborder: 'Job order',
    manpooling: 'Manpooling',
};

const ACCENT_BY_STATUS: Record<
    JobPostDisplayStatus,
    'teal' | 'amber' | 'red' | 'neutral'
> = {
    active: 'teal',
    closed: 'red',
    expired: 'amber',
    archived: 'neutral',
};
const postedDate = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
});

const jobPostColumns: Column<JobPostRow>[] = [
    {
        key: 'position',
        header: 'Position',
        width: '30%',
        cell: (post) => (
            <Link
                href={jobShow(post.id)}
                title={post.job_title}
                className="block max-w-[20rem] truncate text-sm font-bold text-[#102A43]! hover:text-[#1F6F66]!"
            >
                {post.job_title}
            </Link>
        ),
    },
    {
        key: 'job_order',
        header: 'Job order no.',
        width: '13%',
        cell: ({ job_order_number }) =>
            job_order_number ? (
                <span className="font-bold">{job_order_number}</span>
            ) : (
                <span className="text-[#5D7180]">—</span>
            ),
    },
    {
        key: 'posted',
        header: 'Posted',
        width: '10%',
        className: 'text-[#5D7180]',
        cell: (post) => postedDate.format(new Date(post.created_at)),
    },
    {
        key: 'salary',
        header: 'Salary',
        width: '15%',
        cell: (post) => {
            const { amount, period } = formatJobPostSalary(post);

            return (
                <>
                    {amount}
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
        width: '9%',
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
        width: '9%',
        cell: (post) => <JobPostStatusBadge status={post.display_status} />,
    },
    {
        key: 'applicants',
        header: 'Endorsed / vacancies',
        width: '10%',
        align: 'center',
        cell: (post) => (
            <b
                aria-label={`${post.hired_count} endorsed / ${post.vacant_positions} vacancies`}
            >{`${post.hired_count}/${post.vacant_positions}`}</b>
        ),
    },
];

export default function DashboardJobs({
    jobPosts,
    filters,
    kpis,
    canManageJobs,
}: {
    jobPosts: Paginated<JobPostRow>;
    filters: JobPostIndexFilters;
    kpis?: JobPostKpis;
    canManageJobs: boolean;
}) {
    const { errors } = usePage().props;
    const table = useServerTable({
        url: jobs().url,
        filters,
        page: jobPosts.meta.current_page,
        defaults: DEFAULT_FILTERS,
        only: TABLE_PROPS,
    });
    const isFiltered = Boolean(
        filters.q || filters.status || filters.recruitment_type,
    );

    return (
        <>
            <Head title="Jobs" />
            <DashboardPage>
                <PageHeader
                    title="Jobs"
                    subtitle="Track every job post and the applicants it attracts."
                    action={
                        canManageJobs
                            ? {
                                  label: 'Post a job',
                                  icon: Plus,
                                  href: jobsCreate().url,
                                  testId: 'button-post-job',
                              }
                            : undefined
                    }
                />
                <KpiGrid>
                    <KpiCard
                        label="Active Jobs"
                        value={kpis?.active_jobs ?? 0}
                        loading={!kpis}
                        caption="Currently active job posts"
                        icon={BriefcaseBusiness}
                        tone="blue"
                    />
                    <KpiCard
                        label="Total Applicants"
                        value={kpis?.total_applicants ?? 0}
                        loading={!kpis}
                        caption="Across all job posts"
                        icon={Users}
                        tone="violet"
                    />
                    <KpiCard
                        label="With Job Order"
                        value={kpis?.with_job_order ?? 0}
                        loading={!kpis}
                        caption="Non-archived job order posts"
                        icon={ClipboardList}
                        tone="orange"
                    />
                    <KpiCard
                        label="Endorsed"
                        value={kpis?.successful_placements ?? 0}
                        loading={!kpis}
                        caption="Applications at the endorsed stage"
                        icon={BadgeCheck}
                        tone="emerald"
                    />
                </KpiGrid>
                <DataTable<JobPostRow>
                    columns={jobPostColumns}
                    data={jobPosts.data}
                    loading={table.loading}
                    getRowId={(post) => String(post.id)}
                    getRowTestId={(post) => `row-job-${post.id}`}
                    getRowAccent={(post) =>
                        ACCENT_BY_STATUS[post.display_status]
                    }
                    onRowClick={(post) =>
                        router.get(
                            applications({
                                query: {
                                    q: post.job_order_number ?? post.job_title,
                                },
                            }).url,
                        )
                    }
                    renderRowActions={
                        canManageJobs
                            ? (post) => <JobPostActionsMenu post={post} />
                            : undefined
                    }
                    toolbar={
                        <DataTableToolbar data-testid="jobs-table-toolbar">
                            <DataTableField
                                label="Search"
                                htmlFor="filter-search"
                                className="flex-[3_1_280px]"
                            >
                                <DataTableSearch
                                    id="filter-search"
                                    value={table.values.q ?? ''}
                                    onChange={(value) =>
                                        table.setFilter('q', value)
                                    }
                                    placeholder="Search job posts by title, job order no., keyword…"
                                    className="w-full"
                                    data-testid="input-search-jobs"
                                />
                                <InputError message={errors.q} />
                            </DataTableField>
                            <DataTableField
                                label="Sort by"
                                htmlFor="filter-sort"
                            >
                                <DataTableSelect
                                    id="filter-sort"
                                    value={table.values.sort}
                                    onValueChange={(value) =>
                                        table.setFilter('sort', value)
                                    }
                                    options={SORT_OPTIONS}
                                    ariaLabel="Sort job posts by"
                                    data-testid="select-job-sort"
                                />
                            </DataTableField>
                            <DataTableField
                                label="Recruitment type"
                                htmlFor="filter-recruitment-type"
                            >
                                <DataTableSelect<PostingType | 'all'>
                                    id="filter-recruitment-type"
                                    value={
                                        table.values.recruitment_type ?? 'all'
                                    }
                                    onValueChange={(value) =>
                                        table.setFilter(
                                            'recruitment_type',
                                            value === 'all' ? null : value,
                                        )
                                    }
                                    options={RECRUITMENT_TYPE_OPTIONS}
                                    ariaLabel="Filter by recruitment type"
                                    data-testid="select-job-posting-type"
                                />
                            </DataTableField>
                            <DataTableField
                                label="Status"
                                htmlFor="filter-status"
                            >
                                <DataTableSelect<JobPostDisplayStatus | 'all'>
                                    id="filter-status"
                                    value={table.values.status ?? 'all'}
                                    onValueChange={(value) =>
                                        table.setFilter(
                                            'status',
                                            value === 'all' ? null : value,
                                        )
                                    }
                                    options={STATUS_OPTIONS}
                                    ariaLabel="Filter by status"
                                    data-testid="select-job-status-filter"
                                />
                            </DataTableField>
                            <DataTableRefreshButton
                                onClick={table.reset}
                                spinning={table.loading}
                                data-testid="button-refresh-jobs"
                            />
                        </DataTableToolbar>
                    }
                    pagination={{
                        page: table.page,
                        totalPages: jobPosts.meta.last_page,
                        onPageChange: table.setPage,
                        alwaysShow: true,
                        label: 'Jobs pagination',
                        testIdPrefix: 'jobs-pagination',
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
                                    ? 'Try a different keyword, recruitment type or status.'
                                    : 'No job posts are available right now.'
                            }
                            onReset={isFiltered ? table.reset : undefined}
                        />
                    }
                    data-testid="table-jobs"
                />
            </DashboardPage>
        </>
    );
}

DashboardJobs.layout = {
    breadcrumbs: [{ title: 'Jobs', href: jobs() }],
};
