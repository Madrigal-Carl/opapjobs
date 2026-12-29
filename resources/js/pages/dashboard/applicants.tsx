import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    Bookmark,
    CalendarCheck,
    Eye,
    MailCheck,
    Route,
    SearchX,
    ShieldCheck,
    Star,
    UserCheck,
    UserSearch,
    UserX,
    Users,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
    DataTable,
    DataTableField,
    DataTableRefreshButton,
    DataTableSearch,
    DataTableSelect,
    DataTableToolbar,
    type Column,
} from '@/components/dashboard/data-table';
import { rowIconButtonClasses } from '@/components/dashboard/row-icon-button';
import { DashboardEmptyState } from '@/components/dashboard/empty-state';
import { KpiCard, KpiGrid } from '@/components/dashboard/kpi-card';
import { DashboardPage } from '@/components/dashboard/page';
import { PageHeader } from '@/components/dashboard/page-header';
import { ConfirmDialog } from '@/components/system/confirm-dialog';
import { AVAILABILITY_LABELS, type Availability } from '@/data/system/types';
import { useServerTable } from '@/hooks/use-server-table';
import { formatMonths } from '@/lib/format';
import { setApplicantSaved } from '@/lib/saved-applicants';
import { cn } from '@/lib/utils';
import { applicants } from '@/routes/dashboard';
import { applicants as systemApplicants } from '@/routes/dashboard/system';
import {
    status as applicantStatus,
    verificationEmail,
} from '@/routes/dashboard/system/applicants';
import { show as applicantShow } from '@/routes/dashboard/applicants';
import type { Paginated } from '@/types/pagination';

type SortValue = 'experience' | 'name' | 'saved';

type ApplicantRow = {
    id: number;
    name: string;
    initials: string;
    headline: string | null;
    location: string | null;
    pathway: 'landbased' | 'seabased' | null;
    availability: Availability | null;
    experience_months: number;
    skills: string[];
    is_saved: boolean;
    /** Superadmin only. */
    email?: string;
};

type Filters = {
    q: string | null;
    availability: string | null;
    sort: SortValue;
    /** Superadmin only: profiles agencies can't see. */
    status: 'hidden' | 'suspended' | 'unverified' | null;
};

const DEFAULT_FILTERS: Filters = {
    q: null,
    availability: null,
    sort: 'experience',
    status: null,
};
const TABLE_PROPS = ['applicants', 'filters'];

const tag =
    'rounded-[5px] bg-[#EEF1F3] px-2 py-0.5 text-xs font-semibold whitespace-nowrap text-[#3E5466]';

function AvailabilityPill({ value }: { value: Availability | null }) {
    if (value === null) {
        return <span className="text-sm text-[#5D7180]">Not set</span>;
    }

    const now = value === 'immediately';

    return (
        <span
            className={cn(
                'inline-flex items-center gap-1.5 rounded-[5px] px-2.5 py-[3px] text-xs font-semibold whitespace-nowrap',
                now
                    ? 'bg-[#E2F3EA] text-[#1F7A4D]'
                    : 'bg-[#FDF5E3] text-[#A86A0C]',
            )}
        >
            <span
                className={cn(
                    'size-1.5 rounded-full',
                    now ? 'bg-[#1F8A5B]' : 'bg-[#E5A32B]',
                )}
            />
            {now ? 'Available now' : AVAILABILITY_LABELS[value]}
        </span>
    );
}

const columns: Column<ApplicantRow>[] = [
    {
        key: 'applicant',
        header: 'Applicant name',
        width: '17%',
        cell: ({ name, email }) => (
            <>
                <span
                    className="block truncate font-bold text-[#102A43]"
                    title={name}
                >
                    {name}
                </span>
                {email && (
                    <span
                        className="block truncate text-sm text-[#5D7180]"
                        title={email}
                    >
                        {email}
                    </span>
                )}
            </>
        ),
    },
    {
        key: 'specialty',
        header: 'Specialty',
        width: '18%',
        className: 'text-[15px]',
        cell: (applicant) => applicant.headline ?? '—',
    },
    {
        key: 'experience',
        header: 'Experience',
        width: '12%',
        className: 'text-[15px] font-bold text-[#102A43]',
        cell: (applicant) => formatMonths(applicant.experience_months),
    },
    {
        key: 'skills',
        header: 'Skills',
        width: '25%',
        cell: (applicant) => (
            <div className="flex flex-wrap gap-1">
                {applicant.skills.map((skill) => (
                    <span key={skill} className={tag}>
                        {skill}
                    </span>
                ))}
            </div>
        ),
    },
    {
        key: 'availability',
        header: 'Availability',
        width: '14%',
        cell: ({ availability }) => <AvailabilityPill value={availability} />,
    },
];

export default function DashboardApplicants({
    applicants: rows,
    filters,
    kpis,
}: {
    applicants: Paginated<ApplicantRow>;
    filters: Partial<Filters>;
    kpis?: {
        profiles: number;
        available_now: number;
        landbased: number;
        seabased: number;
        saved: number;
    };
}) {
    const { auth } = usePage().props;
    // A superadmin works from the console's list, not the Agency one.
    const isConsoleUser = auth.permissions.includes('view system overview');
    const listRoute = isConsoleUser ? systemApplicants : applicants;
    const [changing, setChanging] = useState<ApplicantRow | null>(null);
    const [saving, setSaving] = useState(false);
    // Stable identity: the table re-syncs whenever this object changes.
    const serverFilters = useMemo<Filters>(
        () => ({
            q: filters.q ?? null,
            availability: filters.availability ?? null,
            sort: filters.sort ?? 'experience',
            status: filters.status ?? null,
        }),
        [filters],
    );

    const table = useServerTable<Filters>({
        url: listRoute().url,
        filters: serverFilters,
        page: rows.meta?.current_page ?? 1,
        defaults: DEFAULT_FILTERS,
        only: TABLE_PROPS,
    });

    // The profile opens with this list's search and sort, so its previous/next stay in it.
    const listQuery = {
        q: serverFilters.q ?? undefined,
        availability: serverFilters.availability ?? undefined,
        sort:
            serverFilters.sort === 'experience'
                ? undefined
                : serverFilters.sort,
    };

    const isFiltered =
        Boolean((table.values.q ?? '').trim()) ||
        table.values.availability !== null ||
        table.values.status !== null;
    const isSuspendedList = serverFilters.status === 'suspended';

    const resendEmail = (applicant: ApplicantRow) =>
        router.post(
            verificationEmail(applicant.id).url,
            {},
            {
                preserveScroll: true,
                onStart: () => setSaving(true),
                onFinish: () => setSaving(false),
                onError: (errors) => {
                    if (errors.email) {
                        toast.error(errors.email);
                    }
                },
            },
        );

    const changeStatus = (applicant: ApplicantRow) =>
        router.patch(
            applicantStatus(applicant.id).url,
            { status: isSuspendedList ? 'active' : 'suspended' },
            {
                preserveScroll: true,
                onStart: () => setSaving(true),
                onSuccess: () => setChanging(null),
                onFinish: () => setSaving(false),
            },
        );

    return (
        <>
            <Head title="Applicants" />

            <DashboardPage>
                <PageHeader
                    title="Applicants"
                    subtitle="Find experienced Filipino professionals for your open roles."
                    actions={
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#379F9A] bg-[#E6F4F2] px-2.5 py-0.5 font-mono text-[10px] font-bold tracking-[0.12em] text-[#1F6F66] uppercase">
                            <ShieldCheck
                                className="size-3"
                                aria-hidden="true"
                            />
                            Shared profiles
                        </span>
                    }
                />

                <KpiGrid>
                    <KpiCard
                        variant="panel"
                        label="Profiles"
                        value={kpis?.profiles ?? 0}
                        loading={!kpis}
                        caption="Visible to Agencies"
                        icon={Users}
                        tone="blue"
                    />
                    <KpiCard
                        variant="panel"
                        label="Available now"
                        value={kpis?.available_now ?? 0}
                        loading={!kpis}
                        caption="Can start immediately"
                        icon={CalendarCheck}
                        tone="teal"
                    />
                    <KpiCard
                        variant="panel"
                        label="Pathway split"
                        value={`${kpis?.landbased ?? 0} / ${kpis?.seabased ?? 0}`}
                        loading={!kpis}
                        caption="Land-based / Sea-based"
                        icon={Route}
                        tone="purple"
                    />
                    <KpiCard
                        variant="panel"
                        label="Saved"
                        value={kpis?.saved ?? 0}
                        loading={!kpis}
                        caption="Your shortlist"
                        icon={Star}
                        tone="amber"
                    />
                </KpiGrid>

                <DataTable
                    tableClassName="min-w-[960px]"
                    data-testid="table-applicants"
                    columns={columns}
                    data={rows.data}
                    loading={table.loading}
                    getRowId={(applicant) => String(applicant.id)}
                    getRowTestId={(applicant) =>
                        `row-applicant-${applicant.id}`
                    }
                    getRowAccent={(applicant) =>
                        applicant.availability === 'immediately'
                            ? 'teal'
                            : 'amber'
                    }
                    renderRowActions={(applicant) => {
                        const isSaved = applicant.is_saved;

                        return (
                            <div className="flex gap-2">
                                {/* Hidden and suspended profiles have no page to open. */}
                                {serverFilters.status === null && (
                                    <>
                                        <Link
                                            href={applicantShow(applicant.id, {
                                                query: listQuery,
                                            })}
                                            aria-label={`View ${applicant.name}'s profile`}
                                            title="View profile"
                                            data-testid={`button-view-applicant-${applicant.id}`}
                                            className={rowIconButtonClasses}
                                        >
                                            <Eye
                                                className="size-[18px]"
                                                strokeWidth={2}
                                                aria-hidden="true"
                                            />
                                        </Link>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setApplicantSaved(
                                                    applicant,
                                                    !isSaved,
                                                    ['applicants', 'kpis'],
                                                )
                                            }
                                            aria-pressed={isSaved}
                                            aria-label={`${isSaved ? 'Unsave' : 'Save'} ${applicant.name}`}
                                            title={isSaved ? 'Unsave' : 'Save'}
                                            data-testid={`button-save-applicant-${applicant.id}`}
                                            className={rowIconButtonClasses}
                                        >
                                            <Bookmark
                                                className={cn(
                                                    'size-[18px]',
                                                    isSaved &&
                                                        'fill-[#379F9A] text-[#379F9A]',
                                                )}
                                                strokeWidth={2}
                                                aria-hidden="true"
                                            />
                                        </button>
                                    </>
                                )}
                                {serverFilters.status === 'unverified' && (
                                    <button
                                        type="button"
                                        onClick={() => resendEmail(applicant)}
                                        disabled={saving}
                                        aria-label={`Resend confirmation email to ${applicant.name}`}
                                        title="Resend confirmation email"
                                        data-testid={`button-resend-applicant-${applicant.id}`}
                                        className={rowIconButtonClasses}
                                    >
                                        <MailCheck
                                            className="size-[18px]"
                                            aria-hidden="true"
                                        />
                                    </button>
                                )}
                                {isConsoleUser && (
                                    <button
                                        type="button"
                                        onClick={() => setChanging(applicant)}
                                        aria-label={`${isSuspendedList ? 'Restore' : 'Suspend'} ${applicant.name}`}
                                        title={
                                            isSuspendedList
                                                ? 'Restore'
                                                : 'Suspend'
                                        }
                                        data-testid={`button-status-applicant-${applicant.id}`}
                                        className={rowIconButtonClasses}
                                    >
                                        {isSuspendedList ? (
                                            <UserCheck
                                                className="size-[18px]"
                                                aria-hidden="true"
                                            />
                                        ) : (
                                            <UserX
                                                className="size-[18px]"
                                                aria-hidden="true"
                                            />
                                        )}
                                    </button>
                                )}
                            </div>
                        );
                    }}
                    toolbar={
                        <DataTableToolbar>
                            <DataTableField
                                label="Search"
                                htmlFor="applicant-search"
                                className="flex-[2_1_260px]"
                            >
                                <DataTableSearch
                                    id="applicant-search"
                                    value={table.values.q ?? ''}
                                    onChange={(value) =>
                                        table.setFilter('q', value || null)
                                    }
                                    placeholder="Search by name, specialty or skill"
                                    data-testid="input-applicant-search"
                                />
                            </DataTableField>
                            <DataTableField label="Availability">
                                <DataTableSelect
                                    value={table.values.availability ?? 'all'}
                                    onValueChange={(value) =>
                                        table.setFilter(
                                            'availability',
                                            value === 'all' ? null : value,
                                        )
                                    }
                                    ariaLabel="Filter by availability"
                                    options={[
                                        {
                                            value: 'all',
                                            label: 'Any availability',
                                        },
                                        ...Object.entries(
                                            AVAILABILITY_LABELS,
                                        ).map(([value, label]) => ({
                                            value,
                                            label:
                                                value === 'immediately'
                                                    ? 'Available now'
                                                    : label,
                                        })),
                                    ]}
                                />
                            </DataTableField>
                            <DataTableField label="Sort by">
                                <DataTableSelect
                                    value={table.values.sort}
                                    onValueChange={(value) =>
                                        table.setFilter(
                                            'sort',
                                            value as SortValue,
                                        )
                                    }
                                    ariaLabel="Sort applicants"
                                    options={[
                                        {
                                            value: 'experience',
                                            label: 'Most experience',
                                        },
                                        { value: 'name', label: 'Name A–Z' },
                                        {
                                            value: 'saved',
                                            label: 'Saved first',
                                        },
                                    ]}
                                />
                            </DataTableField>
                            {isConsoleUser && (
                                <DataTableField label="Show">
                                    <DataTableSelect
                                        value={table.values.status ?? 'visible'}
                                        onValueChange={(value) =>
                                            table.setFilter(
                                                'status',
                                                value === 'visible'
                                                    ? null
                                                    : (value as Filters['status']),
                                            )
                                        }
                                        ariaLabel="Show applicants by account status"
                                        options={[
                                            {
                                                value: 'visible',
                                                label: 'Visible to agencies',
                                            },
                                            {
                                                value: 'hidden',
                                                label: 'Hidden by applicant',
                                            },
                                            {
                                                value: 'suspended',
                                                label: 'Suspended',
                                            },
                                            {
                                                value: 'unverified',
                                                label: 'Unconfirmed',
                                            },
                                        ]}
                                        data-testid="select-applicant-status"
                                    />
                                </DataTableField>
                            )}
                            <DataTableRefreshButton
                                onClick={() => table.reset()}
                            />
                        </DataTableToolbar>
                    }
                    emptyState={
                        <DashboardEmptyState
                            icon={isFiltered ? SearchX : UserSearch}
                            title="No applicants found"
                            message={
                                isFiltered
                                    ? 'Try another skill or name.'
                                    : 'Applicants who share their profile with agencies appear here.'
                            }
                            onReset={isFiltered ? table.reset : undefined}
                        />
                    }
                    pagination={{
                        page: rows.meta?.current_page ?? 1,
                        totalPages: rows.meta?.last_page ?? 1,
                        onPageChange: table.setPage,
                        alwaysShow: true,
                        label: 'Applicants pagination',
                        testIdPrefix: 'applicants-pagination',
                    }}
                />
            </DashboardPage>

            {changing && (
                <ConfirmDialog
                    open
                    onOpenChange={(open) => !open && setChanging(null)}
                    title={
                        isSuspendedList
                            ? `Restore ${changing.name}?`
                            : `Suspend ${changing.name}?`
                    }
                    description={changing.headline ?? 'Applicant account'}
                    consequences={
                        isSuspendedList
                            ? ['They can sign in and apply again.']
                            : [
                                  'They are signed out and can’t sign in.',
                                  'Agencies no longer find their profile.',
                                  'Applications already sent stay with the agency.',
                                  'You can restore them at any time.',
                              ]
                    }
                    confirmLabel={isSuspendedList ? 'Restore' : 'Suspend'}
                    pause={!isSuspendedList}
                    busy={saving}
                    onConfirm={() => changeStatus(changing)}
                    data-testid="dialog-applicant-status"
                />
            )}
        </>
    );
}

DashboardApplicants.layout = {
    breadcrumbs: [
        {
            title: 'Applicants',
            href: applicants(),
        },
    ],
};
