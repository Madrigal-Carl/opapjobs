import { Head, router } from '@inertiajs/react';
import { SystemRowMenu } from '@/components/system/system-row-menu';
import {
    CalendarCheck,
    CalendarClock,
    CalendarDays,
    CalendarX,
    CircleCheck,
    CircleX,
    Eye,
    SearchX,
    UserX,
} from 'lucide-react';
import { useState } from 'react';
import { InterviewStatusBadge } from '@/components/dashboard/badges';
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
import {
    InterviewOutcomeDialog,
    useInterviewStatusUpdate,
} from '@/components/dashboard/interview-actions';
import { InterviewScheduleDialog } from '@/components/dashboard/interview-schedule-dialog';
import { KpiCard, KpiGrid } from '@/components/dashboard/kpi-card';
import { DashboardPage } from '@/components/dashboard/page';
import { PageHeader } from '@/components/dashboard/page-header';
import { useServerTable } from '@/hooks/use-server-table';
import { show as showApplication } from '@/routes/dashboard/applications';
import {
    INTERVIEW_MODE_LABELS,
    INTERVIEW_REPLY_LABELS,
    formatInterviewTime,
    type DashboardInterviewFilters,
    type DashboardInterviewKpis,
    type DashboardInterviewRow,
    type InterviewStatusValue,
} from '@/types/dashboard-interview';
import type { Paginated } from '@/types/pagination';

const DEFAULT_FILTERS: DashboardInterviewFilters = {
    q: null,
    status: null,
    sort: 'upcoming',
    per_page: 10,
};
const TABLE_PROPS = ['interviews', 'filters'];
const UPDATE_PROPS = ['interviews', 'kpis'];

const SORT_OPTIONS = [
    { value: 'upcoming', label: 'Upcoming first' },
    { value: 'newest', label: 'Latest date' },
    { value: 'oldest', label: 'Earliest date' },
];

const STATUS_OPTIONS = [
    { value: 'all', label: 'All statuses' },
    { value: 'scheduled', label: 'Scheduled' },
    { value: 'attended', label: 'Attended' },
    { value: 'not_attended', label: 'Not Attended' },
    { value: 'cancelled', label: 'Cancelled' },
    { value: 'rescheduled', label: 'Rescheduled' },
];

export const interviewColumns: Column<DashboardInterviewRow>[] = [
    {
        key: 'applicant',
        header: 'Applicant name',
        width: '16%',
        cell: ({ applicant_name }) => (
            <span className="font-bold text-[#102A43]">{applicant_name}</span>
        ),
    },
    {
        key: 'job',
        header: 'Job',
        width: '25%',
        cell: ({ job_title, job_order_number }) => (
            <>
                {job_title}
                {job_order_number && (
                    <span className="block text-xs text-[#5D7180]">
                        {job_order_number}
                    </span>
                )}
            </>
        ),
    },
    {
        key: 'when',
        header: 'Date & time',
        width: '21%',
        cell: (row) => (
            <>
                <b>{formatInterviewTime(row)}</b>
                {row.duration_minutes && (
                    <span className="block text-xs text-[#5D7180]">
                        {row.duration_minutes} min
                    </span>
                )}
            </>
        ),
    },
    {
        key: 'where',
        header: 'Type / location',
        width: '22%',
        cell: ({ mode, location, meeting_link }) => {
            const detail = location ?? meeting_link;

            return (
                <>
                    {INTERVIEW_MODE_LABELS[mode]}
                    {detail && (
                        <span className="block text-xs [overflow-wrap:anywhere] text-[#5D7180]">
                            {detail}
                        </span>
                    )}
                </>
            );
        },
    },
    {
        key: 'status',
        header: 'Status',
        width: '11%',
        cell: ({ status, applicant_reply, applicant_reply_note }) => (
            <>
                <InterviewStatusBadge status={status} />
                {applicant_reply && status === 'scheduled' && (
                    <span
                        className="mt-1 block text-xs text-[#5D7180]"
                        title={applicant_reply_note ?? undefined}
                    >
                        {INTERVIEW_REPLY_LABELS[applicant_reply]}
                    </span>
                )}
            </>
        ),
    },
];

function InterviewRowMenu({ row }: { row: DashboardInterviewRow }) {
    const { processing, reasonError, mark } = useInterviewStatusUpdate(
        UPDATE_PROPS,
        row.id,
    );
    const [confirm, setConfirm] = useState<'cancelled' | 'not_attended' | null>(
        null,
    );
    const [rescheduleOpen, setRescheduleOpen] = useState(false);
    const canReschedule = row.can_reschedule && row.status === 'scheduled';

    return (
        <>
            <SystemRowMenu
                label={`Actions for ${row.applicant_name}’s interview`}
                testId={`button-interview-actions-${row.id}`}
                actions={[
                    {
                        label: 'View application',
                        icon: Eye,
                        onSelect: () =>
                            router.get(showApplication(row.application_id).url),
                        testId: `button-view-interview-application-${row.id}`,
                    },
                    ...(canReschedule
                        ? [
                              {
                                  label: 'Reschedule interview',
                                  icon: CalendarClock,
                                  testId: `button-reschedule-interview-${row.id}`,
                                  onSelect: () => setRescheduleOpen(true),
                              },
                          ]
                        : []),
                    ...(row.can_update
                        ? [
                              {
                                  label: 'Mark attended',
                                  icon: CircleCheck,
                                  testId: `button-interview-attended-${row.id}`,
                                  disabled: processing,
                                  onSelect: () => mark('attended'),
                              },
                              {
                                  label: 'Mark not attended',
                                  icon: UserX,
                                  testId: `button-interview-not-attended-${row.id}`,
                                  disabled: processing,
                                  onSelect: () => setConfirm('not_attended'),
                              },
                              {
                                  label: 'Cancel interview',
                                  icon: CircleX,
                                  testId: `button-interview-cancel-${row.id}`,
                                  disabled: processing,
                                  destructive: true,
                                  hint: 'The applicant is emailed your reason',
                                  onSelect: () => setConfirm('cancelled'),
                              },
                          ]
                        : []),
                ]}
            />
            {row.can_update && (
                <InterviewOutcomeDialog
                    outcome={confirm}
                    interviewId={row.id}
                    applicantName={row.applicant_name}
                    busy={processing}
                    onOpenChange={(open) => !open && setConfirm(null)}
                    reasonError={reasonError}
                    onConfirm={(reason) =>
                        confirm && mark(confirm, () => setConfirm(null), reason)
                    }
                />
            )}
            {canReschedule && (
                <InterviewScheduleDialog
                    open={rescheduleOpen}
                    onOpenChange={setRescheduleOpen}
                    applicationId={row.application_id}
                    applicantName={row.applicant_name}
                    subtitle={row.job_title}
                    previous={row}
                    only={UPDATE_PROPS}
                />
            )}
        </>
    );
}

/** What the server sends either schedule page. */
export type InterviewsListProps<Row extends DashboardInterviewRow> = {
    interviews: Paginated<Row>;
    filters: DashboardInterviewFilters;
    kpis?: DashboardInterviewKpis;
};

/**
 * The schedule page shared by Agency staff and the superadmin console, which
 * adds its own Agency column.
 */
export function InterviewsList<Row extends DashboardInterviewRow>({
    url,
    columns = interviewColumns,
    subtitle = 'Every interview you have booked, with how each one went.',
    searchPlaceholder = 'Search by applicant name, job title or job order no…',
    interviews,
    filters,
    kpis,
}: InterviewsListProps<Row> & {
    url: string;
    columns?: Column<Row>[];
    subtitle?: string;
    searchPlaceholder?: string;
}) {
    const table = useServerTable({
        url,
        filters,
        page: interviews.meta.current_page,
        defaults: DEFAULT_FILTERS,
        only: TABLE_PROPS,
    });
    const isFiltered = Boolean(filters.q || filters.status);

    return (
        <>
            <Head title="Schedule" />
            <DashboardPage>
                <PageHeader title="Schedule" subtitle={subtitle} />
                <KpiGrid>
                    <KpiCard
                        label="Interviews Today"
                        value={kpis?.today ?? 0}
                        loading={!kpis}
                        caption="Still scheduled for today"
                        icon={CalendarDays}
                        tone="blue"
                    />
                    <KpiCard
                        label="Upcoming"
                        value={kpis?.upcoming ?? 0}
                        loading={!kpis}
                        caption="Scheduled from now on"
                        icon={CalendarClock}
                        tone="violet"
                    />
                    <KpiCard
                        label="Attended"
                        value={kpis?.attended ?? 0}
                        loading={!kpis}
                        caption="Applicants who showed up"
                        icon={CalendarCheck}
                        tone="emerald"
                    />
                    <KpiCard
                        label="Not Attended"
                        value={kpis?.not_attended ?? 0}
                        loading={!kpis}
                        caption="Missed interviews"
                        icon={CalendarX}
                        tone="orange"
                    />
                </KpiGrid>
                <DataTable<Row>
                    columns={columns}
                    data={interviews.data}
                    loading={table.loading}
                    getRowId={(row) => String(row.id)}
                    getRowTestId={(row) => `row-interview-${row.id}`}
                    onRowClick={(row) =>
                        router.get(showApplication(row.application_id).url)
                    }
                    renderRowActions={(row) => <InterviewRowMenu row={row} />}
                    toolbar={
                        <DataTableToolbar data-testid="schedule-table-toolbar">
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
                                    data-testid="input-search-schedule"
                                />
                            </DataTableField>
                            <DataTableField
                                label="Sort by"
                                htmlFor="filter-sort"
                            >
                                <DataTableSelect<
                                    DashboardInterviewFilters['sort']
                                >
                                    id="filter-sort"
                                    value={table.values.sort}
                                    onValueChange={(value) =>
                                        table.setFilter('sort', value)
                                    }
                                    options={SORT_OPTIONS}
                                    ariaLabel="Sort interviews by"
                                    data-testid="select-schedule-sort"
                                />
                            </DataTableField>
                            <DataTableField
                                label="Status"
                                htmlFor="filter-status"
                            >
                                <DataTableSelect<InterviewStatusValue | 'all'>
                                    id="filter-status"
                                    value={table.values.status ?? 'all'}
                                    onValueChange={(value) =>
                                        table.setFilter(
                                            'status',
                                            value === 'all' ? null : value,
                                        )
                                    }
                                    options={STATUS_OPTIONS}
                                    ariaLabel="Filter interview status"
                                    data-testid="select-schedule-status"
                                />
                            </DataTableField>
                            <DataTableRefreshButton
                                onClick={table.reset}
                                spinning={table.loading}
                                data-testid="button-refresh-schedule"
                            />
                        </DataTableToolbar>
                    }
                    pagination={{
                        page: table.page,
                        totalPages: interviews.meta.last_page,
                        onPageChange: table.setPage,
                        alwaysShow: true,
                        label: 'Schedule pagination',
                        testIdPrefix: 'schedule-pagination',
                    }}
                    emptyState={
                        <DashboardEmptyState
                            icon={isFiltered ? SearchX : CalendarDays}
                            title={
                                isFiltered
                                    ? 'No interviews match your filters'
                                    : 'No interviews yet'
                            }
                            message={
                                isFiltered
                                    ? 'Try a different applicant name, job title, job order no. or status.'
                                    : 'Interviews appear here once you move a shortlisted application to For Interview.'
                            }
                            onReset={isFiltered ? table.reset : undefined}
                        />
                    }
                    data-testid="table-schedule"
                />
            </DashboardPage>
        </>
    );
}
