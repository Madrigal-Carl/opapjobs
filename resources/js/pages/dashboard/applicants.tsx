import { Head } from '@inertiajs/react';
import {
    Bookmark,
    CalendarCheck,
    Route,
    SearchX,
    ShieldCheck,
    Star,
    UserSearch,
    Users,
} from 'lucide-react';
import { useState } from 'react';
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
import { DashboardEmptyState } from '@/components/dashboard/empty-state';
import { KpiCard, KpiGrid } from '@/components/dashboard/kpi-card';
import { DashboardPage } from '@/components/dashboard/page';
import { PageHeader } from '@/components/dashboard/page-header';
import {
    APPLICANTS_PER_PAGE,
    AVAILABILITY_OPTIONS,
    getApplicantPage,
    getApplicantSummary,
} from '@/data/selectors';
import { cn } from '@/lib/utils';
import { applicants } from '@/routes/dashboard';
import { useResetPageOnChange, useUrlState } from '@/hooks/use-url-state';

type SortValue = 'experience' | 'name' | 'saved';
type Applicant = ReturnType<typeof getApplicantPage>['items'][number];

const tag =
    'rounded-[5px] bg-[#EEF1F3] px-2 py-0.5 text-xs font-semibold whitespace-nowrap text-[#3E5466]';

export default function DashboardApplicants() {
    const [keyword, setKeyword] = useUrlState('q', '');
    const [availability, setAvailability] = useUrlState('availability', 'all');
    const [sort, setSort] = useUrlState<SortValue>('sort', 'experience');
    const [page, setPage] = useUrlState('page', 1);
    const [saved, setSaved] = useState<number[]>([]);

    useResetPageOnChange([keyword, availability, sort], setPage);

    const query = {
        q: keyword,
        savedIds: saved,
        availability,
        sort,
    };
    const results = getApplicantPage({
        ...query,
        page,
        perPage: APPLICANTS_PER_PAGE,
    });
    const summary = getApplicantSummary(query);
    const availableNow = getApplicantSummary({
        ...query,
        availability: 'Available now',
    }).total;
    const isFiltered = keyword.trim() !== '' || availability !== 'all';

    const resetFilters = () => {
        setKeyword('');
        setAvailability('all');
        setSort('experience');
        setPage(1);
    };

    const toggleSave = (id: number, name: string) => {
        setSaved((current) =>
            current.includes(id)
                ? current.filter((item) => item !== id)
                : [...current, id],
        );
        toast.success(
            saved.includes(id)
                ? `${name} removed from saved applicants.`
                : `${name} saved.`,
        );
    };

    const columns: Column<Applicant>[] = [
        {
            key: 'applicant',
            header: 'Applicant',
            width: '17%',
            cell: (applicant) => (
                <>
                    <span className="text-[15px] text-[#102A43]">
                        {applicant.name}
                    </span>
                    <span className="block text-xs text-[#5D7180]">
                        {applicant.location}
                    </span>
                </>
            ),
        },
        {
            key: 'specialty',
            header: 'Specialty',
            width: '18%',
            className: 'text-[15px]',
            cell: (applicant) => applicant.role,
        },
        {
            key: 'experience',
            header: 'Experience',
            width: '9%',
            className: 'text-[15px]',
            cell: (applicant) => applicant.experience,
        },
        {
            key: 'skills',
            header: 'Skills',
            width: '28%',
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
            cell: ({ availability: value }) => {
                const now = value === 'Available now';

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
                        {now ? value : value.replace('Available in', 'In')}
                    </span>
                );
            },
        },
    ];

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
                            Verified profiles
                        </span>
                    }
                />

                <KpiGrid>
                    <KpiCard
                        variant="panel"
                        label="Profiles"
                        value={summary.total}
                        caption="Visible to Agencies"
                        icon={Users}
                        tone="blue"
                    />
                    <KpiCard
                        variant="panel"
                        label="Available now"
                        value={availableNow}
                        caption="Can start immediately"
                        icon={CalendarCheck}
                        tone="teal"
                    />
                    <KpiCard
                        variant="panel"
                        label="Pathway split"
                        value={`${summary.landbased} / ${summary.seabased}`}
                        caption="Land-based / Sea-based"
                        icon={Route}
                        tone="purple"
                    />
                    <KpiCard
                        variant="panel"
                        label="Saved"
                        value={saved.length}
                        caption="Your shortlist"
                        icon={Star}
                        tone="amber"
                    />
                </KpiGrid>

                <DataTable
                    tableClassName="min-w-[960px]"
                    data-testid="table-applicants"
                    columns={columns}
                    data={results.items}
                    getRowId={(applicant) => String(applicant.id)}
                    getRowTestId={(applicant) =>
                        `row-applicant-${applicant.id}`
                    }
                    getRowAccent={(applicant) =>
                        applicant.availability === 'Available now'
                            ? 'teal'
                            : 'amber'
                    }
                    renderRowActions={(applicant) => {
                        const isSaved = saved.includes(applicant.id);

                        return (
                            <button
                                type="button"
                                onClick={() =>
                                    toggleSave(applicant.id, applicant.name)
                                }
                                aria-pressed={isSaved}
                                aria-label={`${isSaved ? 'Unsave' : 'Save'} ${applicant.name}`}
                                data-testid={`button-save-applicant-${applicant.id}`}
                                className="flex size-12 cursor-pointer items-center justify-center rounded-md border border-[#DBE3E5] bg-white text-[#3E5466]"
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
                                    value={keyword}
                                    onChange={setKeyword}
                                    placeholder="Search by name, specialty or skill"
                                    data-testid="input-applicant-search"
                                />
                            </DataTableField>
                            <DataTableField label="Availability">
                                <DataTableSelect
                                    value={availability}
                                    onValueChange={setAvailability}
                                    ariaLabel="Filter by availability"
                                    options={[
                                        {
                                            value: 'all',
                                            label: 'Any availability',
                                        },
                                        ...AVAILABILITY_OPTIONS,
                                    ]}
                                />
                            </DataTableField>
                            <DataTableField label="Sort by">
                                <DataTableSelect
                                    value={sort}
                                    onValueChange={setSort}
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
                            <DataTableRefreshButton onClick={resetFilters} />
                        </DataTableToolbar>
                    }
                    emptyState={
                        <DashboardEmptyState
                            icon={isFiltered ? SearchX : UserSearch}
                            title="No applicants found"
                            message={
                                isFiltered
                                    ? 'No matching profiles. Try another skill or name.'
                                    : 'Applicant profiles will appear here once added to the pool.'
                            }
                            onReset={isFiltered ? resetFilters : undefined}
                        />
                    }
                    pagination={{
                        page: results.page,
                        totalPages: results.totalPages,
                        onPageChange: setPage,
                        alwaysShow: true,
                        label: 'Applicants pagination',
                        testIdPrefix: 'applicants-pagination',
                    }}
                />

                <p className="text-sm text-[#5D7180]">
                    Contact details are shared only after an introduction.
                </p>
            </DashboardPage>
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
