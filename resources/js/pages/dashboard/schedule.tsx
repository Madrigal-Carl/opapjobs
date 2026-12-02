import { Head, Link, router } from '@inertiajs/react';
import {
    CalendarCheck,
    CalendarClock,
    CalendarDays,
    CalendarX,
    CircleCheck,
    CircleX,
    Eye,
    MoreHorizontal,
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
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useServerTable } from '@/hooks/use-server-table';
import { schedule as scheduleRoute } from '@/routes/dashboard';
import { show as showApplication } from '@/routes/dashboard/applications';
import {
    INTERVIEW_MODE_LABELS,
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

const interviewColumns: Column<DashboardInterviewRow>[] = [
    {
        key: 'applicant',
        header: 'Applicant name',
        width: '22%',
        cell: ({ applicant_name }) => (
            <span
                className="block max-w-[18rem] truncate font-bold text-[var(--navy-deep)]"
                title={applicant_name}
            >
                {applicant_name}
            </span>
        ),
    },
    {
        key: 'job',
        header: 'Job',
        width: '22%',
        cell: ({ job_title, job_order_number }) => (
            <span className="block max-w-[18rem] min-w-0">
                <span
                    className="block truncate text-[var(--navy-deep)]"
                    title={job_title}
                >
                    {job_title}
                </span>
                {job_order_number && (
                    <span className="block truncate text-xs text-[var(--slate)]">
                        {job_order_number}
                    </span>
                )}
            </span>
        ),
    },
    {
        key: 'when',
        header: 'Date & time',
        width: '22%',
        className: 'whitespace-nowrap',
        cell: (row) => (
            <span className="block">
                <span className="block font-semibold text-[var(--navy-deep)]">
                    {formatInterviewTime(row)}
                </span>
                {row.duration_minutes && (
                    <span className="block text-xs text-[var(--slate)]">
                        {row.duration_minutes} min
                    </span>
                )}
            </span>
        ),
    },
    {
        key: 'where',
        header: 'Type / location',
        width: '18%',
        cell: ({ mode, location, meeting_link }) => {
            const detail = location ?? meeting_link;

            return (
                <span className="block max-w-[14rem] min-w-0">
                    <span className="block text-[var(--navy-deep)]">
                        {INTERVIEW_MODE_LABELS[mode]}
                    </span>
                    {detail && (
                        <span
                            className="block truncate text-xs text-[var(--slate)]"
                            title={detail}
                        >
                            {detail}
                        </span>
                    )}
                </span>
            );
        },
    },
    {
        key: 'status',
        header: 'Status',
        width: '12%',
        cell: ({ status }) => <InterviewStatusBadge status={status} />,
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
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Actions for ${row.applicant_name}’s interview`}
                        data-testid={`button-interview-actions-${row.id}`}
                    >
                        <MoreHorizontal className="size-4" aria-hidden="true" />
                    </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                    <DropdownMenuItem asChild>
                        <Link href={showApplication(row.application_id)}>
                            <Eye className="size-4" aria-hidden="true" />
                            View application
                        </Link>
                    </DropdownMenuItem>
                    {canReschedule && (
                        <DropdownMenuItem
                            onSelect={() => setRescheduleOpen(true)}
                            data-testid={`button-reschedule-interview-${row.id}`}
                        >
                            <CalendarClock
                                className="size-4"
                                aria-hidden="true"
                            />
                            Reschedule
                        </DropdownMenuItem>
                    )}
                    {row.can_update && (
                        <>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                                disabled={processing}
                                onSelect={() => mark('attended')}
                                data-testid={`button-interview-attended-${row.id}`}
                            >
                                <CircleCheck
                                    className="size-4"
                                    aria-hidden="true"
                                />
                                Mark attended
                            </DropdownMenuItem>
                            <DropdownMenuItem
                                disabled={processing}
                                onSelect={() => setConfirm('not_attended')}
                                data-testid={`button-interview-not-attended-${row.id}`}
                            >
                                <UserX className="size-4" aria-hidden="true" />
                                Mark not attended
                            </DropdownMenuItem>
                            <DropdownMenuItem
                                variant="destructive"
                                disabled={processing}
                                onSelect={() => setConfirm('cancelled')}
                                data-testid={`button-interview-cancel-${row.id}`}
                            >
                                <CircleX
                                    className="size-4"
                                    aria-hidden="true"
                                />
                                Cancel interview
                            </DropdownMenuItem>
                        </>
                    )}
                </DropdownMenuContent>
            </DropdownMenu>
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
                    previous={row}
                    only={UPDATE_PROPS}
                />
            )}
        </>
    );
}

export default function DashboardSchedule({
    interviews,
    filters,
    kpis,
}: {
    interviews: Paginated<DashboardInterviewRow>;
    filters: DashboardInterviewFilters;
    kpis?: DashboardInterviewKpis;
}) {
    const table = useServerTable({
        url: scheduleRoute().url,
        filters,
        page: interviews.meta.current_page,
        defaults: DEFAULT_FILTERS,
        only: TABLE_PROPS,
    });
    const isFiltered = Boolean(filters.q || filters.status);

    return (
        <>
            <Head title="Schedule" />
            <DashboardPage className="md:px-8">
                <PageHeader
                    title="Schedule"
                    subtitle="Every interview you have booked, with how each one went."
                />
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
                <DataTable<DashboardInterviewRow>
                    columns={interviewColumns}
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
                                className="basis-full sm:min-w-64 sm:flex-1 sm:basis-auto"
                            >
                                <DataTableSearch
                                    id="filter-search"
                                    value={table.values.q ?? ''}
                                    onChange={(value) =>
                                        table.setFilter('q', value)
                                    }
                                    placeholder="Search by applicant name, job title or job order no..."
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

DashboardSchedule.layout = {
    breadcrumbs: [
        {
            title: 'Schedule',
            href: scheduleRoute(),
        },
    ],
};
