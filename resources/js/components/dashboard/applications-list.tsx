import { Head, router } from '@inertiajs/react';
import {
    ArrowRight,
    CircleX,
    Download,
    Eye,
    FileSearch,
    SearchX,
    UserCheck,
    UserPlus,
    Users,
} from 'lucide-react';
import { useState } from 'react';
import {
    RejectApplicationDialog,
    useApplicationStageTransition,
} from '@/components/dashboard/application-actions';
import { StageBadge } from '@/components/dashboard/badges';
import {
    DataTable,
    DataTableField,
    DataTableRefreshButton,
    DataTableSearch,
    DataTableSelect,
    DataTableToolbar,
    type Column,
    type DataTableAccent,
} from '@/components/dashboard/data-table';
import { DashboardEmptyState } from '@/components/dashboard/empty-state';
import { InterviewScheduleDialog } from '@/components/dashboard/interview-schedule-dialog';
import { KpiCard, KpiGrid } from '@/components/dashboard/kpi-card';
import { DashboardPage } from '@/components/dashboard/page';
import { PageHeader } from '@/components/dashboard/page-header';
import { Button } from '@/components/ui/button';
import { SystemRowMenu } from '@/components/system/system-row-menu';
import { useServerTable } from '@/hooks/use-server-table';
import {
    exportMethod as exportApplications,
    show as showApplication,
} from '@/routes/dashboard/applications';

import {
    APPLICATION_STAGE_LABELS,
    type ApplicationStageValue,
    type DashboardApplicationFilters,
    type DashboardApplicationKpis,
    type DashboardApplicationRow,
} from '@/types/dashboard-application';
import type { Paginated } from '@/types/pagination';

const DEFAULT_FILTERS: DashboardApplicationFilters = {
    q: null,
    sort: 'newest',
    stage: null,
    per_page: 10,
};
const TABLE_PROPS = ['applications', 'filters'];
const TRANSITION_PROPS = ['applications', 'kpis'];

const SORT_OPTIONS = [
    { value: 'newest', label: 'Newest' },
    { value: 'oldest', label: 'Oldest' },
];

const STAGE_OPTIONS = [
    { value: 'all', label: 'All stages' },
    { value: 'pending', label: 'Pending' },
    { value: 'reviewed', label: 'Reviewed' },
    { value: 'shortlisted', label: 'Shortlisted' },
    { value: 'for_interview', label: 'For Interview' },
    { value: 'endorsed', label: 'Endorsed' },
    { value: 'not_selected', label: 'Not Selected' },
    { value: 'withdrawn', label: 'Withdrawn' },
];

/** Row accent bars, matched to the stage badges. */
const ACCENT_BY_STAGE: Record<ApplicationStageValue, DataTableAccent> = {
    pending: 'amber',
    reviewed: 'teal',
    shortlisted: 'neutral',
    for_interview: 'navy',
    endorsed: 'teal',
    not_selected: 'red',
    withdrawn: 'neutral',
};

const appliedDate = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
});

export const applicationColumns: Column<DashboardApplicationRow>[] = [
    {
        key: 'applicant',
        header: 'Applicant name',
        width: '19%',
        cell: ({ applicant_name }) => (
            <span
                className="block max-w-[20rem] truncate font-bold text-[#102A43]"
                title={applicant_name}
            >
                {applicant_name}
            </span>
        ),
    },
    {
        key: 'job',
        header: 'Applied for',
        width: '31%',
        cell: ({ job_title, employer_name }) => (
            <span
                className="block text-[#17334B]"
                title={
                    employer_name
                        ? `${job_title} — ${employer_name}`
                        : job_title
                }
            >
                {job_title}
            </span>
        ),
    },
    {
        key: 'job_order',
        header: 'Job order no.',
        width: '14%',
        cell: ({ job_order_number }) => (
            <span
                className="block max-w-[10rem] truncate text-[#17334B]"
                title={job_order_number ?? undefined}
            >
                {job_order_number ?? '—'}
            </span>
        ),
    },
    {
        key: 'stage',
        header: 'Stage',
        width: '14%',
        cell: ({ stage }) => (
            <StageBadge stage={APPLICATION_STAGE_LABELS[stage]} />
        ),
    },
    {
        key: 'applied',
        header: 'Applied on',
        width: '16%',
        className: 'whitespace-nowrap text-[#5D7180]',
        cell: ({ submitted_at }) => appliedDate.format(new Date(submitted_at)),
    },
];

function ApplicationRowMenu({
    row,
    canManage,
}: {
    row: DashboardApplicationRow;
    canManage: boolean;
}) {
    const { processing, proceed, reject } = useApplicationStageTransition(
        TRANSITION_PROPS,
        row.id,
    );
    const [rejectOpen, setRejectOpen] = useState(false);
    const [scheduleOpen, setScheduleOpen] = useState(false);
    const canProceed = canManage && row.can_proceed;
    // Moving to For Interview means booking the interview first.
    const needsInterview = row.next_stage === 'for_interview';
    const canReject = canManage && row.can_reject;

    return (
        <>
            <SystemRowMenu
                label={`Actions for ${row.applicant_name}`}
                testId={`button-application-actions-${row.id}`}
                actions={[
                    {
                        label: 'View application',
                        icon: Eye,
                        testId: `button-view-application-${row.id}`,
                        onSelect: () => router.get(showApplication(row.id).url),
                    },
                    ...(canProceed
                        ? [
                              {
                                  label: row.next_stage
                                      ? `Proceed to ${APPLICATION_STAGE_LABELS[row.next_stage]}`
                                      : 'Proceed',
                                  icon: ArrowRight,
                                  testId: `button-proceed-application-${row.id}`,
                                  disabled: processing,
                                  onSelect: () =>
                                      needsInterview
                                          ? setScheduleOpen(true)
                                          : proceed(),
                              },
                          ]
                        : []),
                    ...(canReject
                        ? [
                              {
                                  label: 'Mark as not selected',
                                  icon: CircleX,
                                  testId: `button-reject-application-${row.id}`,
                                  disabled: processing,
                                  destructive: true,
                                  hint: 'The applicant gets an email about it',
                                  onSelect: () => setRejectOpen(true),
                              },
                          ]
                        : []),
                ]}
            />
            {canProceed && needsInterview && (
                <InterviewScheduleDialog
                    open={scheduleOpen}
                    onOpenChange={setScheduleOpen}
                    applicationId={row.id}
                    applicantName={row.applicant_name}
                    subtitle={row.job_title}
                    only={TRANSITION_PROPS}
                />
            )}
            {canReject && (
                <RejectApplicationDialog
                    applicationId={row.id}
                    applicantName={row.applicant_name}
                    open={rejectOpen}
                    busy={processing}
                    onOpenChange={setRejectOpen}
                    onConfirm={(note) => {
                        reject(note);
                        setRejectOpen(false);
                    }}
                />
            )}
        </>
    );
}

/** What the server sends either applications page. */
export type ApplicationsListProps<Row extends DashboardApplicationRow> = {
    applications: Paginated<Row>;
    filters: DashboardApplicationFilters;
    kpis?: DashboardApplicationKpis;
    canManageApplications?: boolean;
};

/**
 * The applications page shared by Agency staff and the superadmin console,
 * which adds its own Agency column.
 */
export function ApplicationsList<Row extends DashboardApplicationRow>({
    url,
    columns = applicationColumns,
    searchPlaceholder = 'Search by applicant name, job title or job order no…',
    emptyMessage = 'Applications will appear here once applicants apply to your job posts.',
    applications,
    filters,
    kpis,
    canManageApplications = false,
    canExport = false,
}: ApplicationsListProps<Row> & {
    url: string;
    /** The export covers one agency's own applications, so the console has none. */
    canExport?: boolean;
    columns?: Column<Row>[];
    searchPlaceholder?: string;
    emptyMessage?: string;
}) {
    const table = useServerTable({
        url,
        filters,
        page: applications.meta.current_page,
        defaults: DEFAULT_FILTERS,
        only: TABLE_PROPS,
    });
    const isFiltered = Boolean(filters.q || filters.stage);

    return (
        <>
            <Head title="Applications" />
            <DashboardPage>
                <PageHeader
                    title="Applications"
                    subtitle="Keep promising applicants informed at every step."
                    actions={
                        canExport && (
                            <Button asChild variant="secondary" size="md">
                                {/* A plain link: Inertia can't receive a file. */}
                                <a
                                    href={
                                        exportApplications({
                                            query: {
                                                q: filters.q || undefined,
                                                stage:
                                                    filters.stage ?? undefined,
                                                sort: filters.sort,
                                            },
                                        }).url
                                    }
                                    data-testid="button-export-applications"
                                >
                                    <Download
                                        className="size-4"
                                        aria-hidden="true"
                                    />
                                    Export to CSV
                                </a>
                            </Button>
                        )
                    }
                />
                <KpiGrid>
                    <KpiCard
                        label="Total Applicants"
                        value={kpis?.total_applicants ?? 0}
                        loading={!kpis}
                        caption="Across all job posts"
                        icon={Users}
                        tone="violet"
                    />
                    <KpiCard
                        label="New Applications Today"
                        value={kpis?.new_today ?? 0}
                        loading={!kpis}
                        caption="Applied today"
                        icon={UserPlus}
                        tone="blue"
                    />
                    <KpiCard
                        label="Reviewed"
                        value={kpis?.reviewed ?? 0}
                        loading={!kpis}
                        caption="Applications at the reviewed stage"
                        icon={FileSearch}
                        tone="orange"
                    />
                    <KpiCard
                        label="Shortlisted Applicants"
                        value={kpis?.shortlisted ?? 0}
                        loading={!kpis}
                        caption="Moved to the shortlist"
                        icon={UserCheck}
                        tone="emerald"
                    />
                </KpiGrid>
                <DataTable<Row>
                    columns={columns}
                    data={applications.data}
                    loading={table.loading}
                    getRowId={(row) => String(row.id)}
                    getRowTestId={(row) => `row-application-${row.id}`}
                    getRowAccent={(row) => ACCENT_BY_STAGE[row.stage]}
                    renderRowActions={(row) => (
                        <ApplicationRowMenu
                            row={row}
                            canManage={canManageApplications}
                        />
                    )}
                    toolbar={
                        <DataTableToolbar data-testid="applications-table-toolbar">
                            <DataTableField
                                label="Search"
                                htmlFor="filter-search"
                                className="flex-[3_1_300px]"
                            >
                                <DataTableSearch
                                    id="filter-search"
                                    value={table.values.q ?? ''}
                                    onChange={(value) =>
                                        table.setFilter('q', value)
                                    }
                                    placeholder={searchPlaceholder}
                                    className="w-full"
                                    data-testid="input-search-applications"
                                />
                            </DataTableField>
                            <DataTableField
                                label="Sort by"
                                htmlFor="filter-sort"
                            >
                                <DataTableSelect<
                                    DashboardApplicationFilters['sort']
                                >
                                    id="filter-sort"
                                    value={table.values.sort}
                                    onValueChange={(value) =>
                                        table.setFilter('sort', value)
                                    }
                                    options={SORT_OPTIONS}
                                    ariaLabel="Sort applications by"
                                    data-testid="select-application-sort"
                                />
                            </DataTableField>
                            <DataTableField
                                label="Stage"
                                htmlFor="filter-stage"
                            >
                                <DataTableSelect<ApplicationStageValue | 'all'>
                                    id="filter-stage"
                                    value={table.values.stage ?? 'all'}
                                    onValueChange={(value) =>
                                        table.setFilter(
                                            'stage',
                                            value === 'all' ? null : value,
                                        )
                                    }
                                    options={STAGE_OPTIONS}
                                    ariaLabel="Filter application stage"
                                    data-testid="select-application-stage"
                                />
                            </DataTableField>
                            <DataTableRefreshButton
                                onClick={table.reset}
                                spinning={table.loading}
                                data-testid="button-refresh-applications"
                            />
                        </DataTableToolbar>
                    }
                    pagination={{
                        page: table.page,
                        totalPages: applications.meta.last_page,
                        onPageChange: table.setPage,
                        alwaysShow: true,
                        label: 'Applications pagination',
                        testIdPrefix: 'applications-pagination',
                    }}
                    emptyState={
                        <DashboardEmptyState
                            icon={isFiltered ? SearchX : Users}
                            title={
                                isFiltered
                                    ? 'No applications match your filters'
                                    : 'No applications yet'
                            }
                            message={
                                isFiltered
                                    ? 'Try a different applicant name, job title, job order no. or stage.'
                                    : emptyMessage
                            }
                            onReset={isFiltered ? table.reset : undefined}
                        />
                    }
                    data-testid="table-applications"
                />
            </DashboardPage>
        </>
    );
}
