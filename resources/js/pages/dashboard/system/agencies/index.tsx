import { Head, Link, router } from '@inertiajs/react';
import {
    Archive,
    ArchiveRestore,
    Building2,
    Eye,
    Pause,
    Play,
    SearchX,
    ShieldAlert,
    ShieldCheck,
    Users,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import type { StatusPillTone } from '@/components/dashboard/badges';
import { PathwayBadge, StatusPill } from '@/components/dashboard/badges';
import { FilterChip } from '@/components/dashboard/filter-chip';
import { DashboardEmptyState } from '@/components/dashboard/empty-state';
import type { Column } from '@/components/dashboard/data-table';
import {
    DataTable,
    DataTableField,
    DataTableRefreshButton,
    DataTableSearch,
    DataTableSelect,
    DataTableToolbar,
} from '@/components/dashboard/data-table';
import { AgencyLogo } from '@/components/site/agency-logo';
import { BulkBar } from '@/components/system/bulk-bar';
import { ConfirmDialog } from '@/components/system/confirm-dialog';
import { KpiCard, KpiGrid } from '@/components/system/system-kpi-card';
import { SeatMeter } from '@/components/system/seat-meter';
import { SystemPage } from '@/components/system/system-page';
import { SystemPageHeader } from '@/components/system/system-page-header';
import { SystemRowMenu } from '@/components/system/system-row-menu';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { useRowSelection } from '@/hooks/use-row-selection';
import { useServerTable } from '@/hooks/use-server-table';
import * as system from '@/routes/dashboard/system';
import {
    archive as archiveRoute,
    bulkArchive as bulkArchiveRoute,
    create as agencyCreate,
    reactivate as reactivateRoute,
    restore as restoreRoute,
    show as agencyShow,
    suspend as suspendRoute,
} from '@/routes/dashboard/system/agencies';
import type { Pathway } from '@/types/agency';
import type { Paginated } from '@/types/pagination';
import type {
    AgencyStatus,
    SystemAgencyFilters,
    SystemAgencyKpis,
    SystemAgencyRow,
} from '@/types/system-agency';
import { pathwayLabel } from '@/data/system/helpers';

/**
 * Agencies, all agencies in one list (§4.4).
 *
 * Search, two filters and a sort run on the server and live in the URL; the
 * row menu offers the reversible verbs only, and bulk archive works on the
 * selected rows of the current page.
 */

type StatusFilter = SystemAgencyFilters['status'];
type PathwayFilter = 'all' | Pathway;
type SortKey = SystemAgencyFilters['sort'];
type Filters = {
    q: string | null;
    pathway: Pathway | null;
    status: StatusFilter;
    sort: SortKey;
};

const DEFAULT_FILTERS: Filters = {
    q: null,
    pathway: null,
    status: 'current',
    sort: 'name',
};
const TABLE_PROPS = ['agencies', 'filters'];

const STATUS_LABELS: Record<AgencyStatus, string> = {
    active: 'Active',
    suspended: 'Suspended',
    archived: 'Archived',
};

const STATUS_TONE: Record<AgencyStatus, StatusPillTone> = {
    active: 'success',
    suspended: 'warning',
    archived: 'neutral',
};

const ACCENT: Record<AgencyStatus, 'teal' | 'amber' | 'neutral'> = {
    active: 'teal',
    suspended: 'amber',
    archived: 'neutral',
};

const PATHWAY_OPTIONS = [
    { value: 'all', label: 'All pathways' },
    { value: 'landbased', label: 'Land-based' },
    { value: 'seabased', label: 'Sea-based' },
];

/** `current` deliberately excludes archived — archive removes a record from lists. */
const STATUS_OPTIONS = [
    { value: 'current', label: 'Active and suspended' },
    { value: 'active', label: 'Active' },
    { value: 'suspended', label: 'Suspended' },
    { value: 'archived', label: 'Archived' },
];

const SORT_OPTIONS = [
    { value: 'name', label: 'Name A–Z' },
    { value: 'newest', label: 'Newest first' },
    { value: 'staff', label: 'Most staff seats' },
    { value: 'posts', label: 'Most job posts' },
];

type Verb = 'suspend' | 'reactivate' | 'archive' | 'restore';

type PendingAction =
    | { kind: Verb; agency: SystemAgencyRow }
    | { kind: 'bulk-archive'; agencies: SystemAgencyRow[] };

const VERB_ROUTES = {
    suspend: suspendRoute,
    reactivate: reactivateRoute,
    archive: archiveRoute,
    restore: restoreRoute,
};

const PAST_TENSE: Record<Verb, string> = {
    suspend: 'suspended',
    reactivate: 'reactivated',
    archive: 'archived',
    restore: 'restored',
};

export default function SystemAgencies({
    agencies: rows,
    filters,
    kpis,
}: {
    agencies: Paginated<SystemAgencyRow>;
    filters: Partial<Filters>;
    kpis?: SystemAgencyKpis;
}) {
    const selection = useRowSelection();
    const [pending, setPending] = useState<PendingAction | null>(null);
    const [saving, setSaving] = useState(false);

    // Stable identity: the table re-syncs whenever this object changes.
    const serverFilters = useMemo<Filters>(
        () => ({
            q: filters.q ?? null,
            pathway: filters.pathway ?? null,
            status: filters.status ?? 'current',
            sort: filters.sort ?? 'name',
        }),
        [filters],
    );

    const table = useServerTable<Filters>({
        url: system.agencies().url,
        filters: serverFilters,
        page: rows.meta?.current_page ?? 1,
        defaults: DEFAULT_FILTERS,
        only: TABLE_PROPS,
    });

    const q = table.values.q ?? '';
    const pathway: PathwayFilter = table.values.pathway ?? 'all';
    const status = table.values.status;
    const isFiltered =
        q.trim() !== '' || pathway !== 'all' || status !== 'current';
    const resetFilters = () => {
        selection.clear();
        table.reset();
    };
    const pageIds = rows.data.map((agency) => String(agency.id));
    const selectAllOnPage = () => selection.setMany(pageIds, true);

    function confirmPending() {
        if (!pending) {
            return;
        }

        const request =
            pending.kind === 'bulk-archive'
                ? {
                      url: bulkArchiveRoute().url,
                      data: {
                          ids: pending.agencies.map((agency) => agency.id),
                      },
                      message: `${pending.agencies.length} agencies archived.`,
                  }
                : {
                      url: VERB_ROUTES[pending.kind](pending.agency.id).url,
                      data: {},
                      message: `“${pending.agency.name}” ${PAST_TENSE[pending.kind]}.`,
                  };

        router.post(request.url, request.data, {
            preserveScroll: true,
            onStart: () => setSaving(true),
            onFinish: () => setSaving(false),
            onSuccess: () => {
                toast.success(request.message);
                selection.clear();
                setPending(null);
            },
            onError: () => toast.error('That didn’t save. Try again.'),
        });
    }

    function dialogCopy(action: PendingAction) {
        if (action.kind === 'bulk-archive') {
            const posts = action.agencies.reduce(
                (sum, agency) => sum + agency.posts,
                0,
            );

            return {
                title: `Archive ${action.agencies.length} agencies?`,
                description:
                    'They leave every list and the public site straight away.',
                consequences: [
                    `${posts} job posts stay attached and keep the status they already have.`,
                    'Each Agency can be brought back on its own from the Archived filter.',
                    'Their staff can’t post or edit jobs until it is restored.',
                ],
                confirmLabel: 'Archive agencies',
                destructive: true,
                testId: 'confirm-agency-bulk-archive',
            };
        }

        const { agency, kind } = action;

        if (kind === 'suspend') {
            return {
                title: 'Suspend this agency?',
                description: `“${agency.name}” and its job posts leave the public site.`,
                consequences: [
                    'Its staff can’t post or edit jobs. They can still sign in.',
                    `${agency.staff} of ${agency.seats} staff seats stay held while suspended.`,
                    'You can reactivate it at any time.',
                ],
                confirmLabel: 'Suspend',
                destructive: true,
                testId: 'confirm-agency-suspend',
            };
        }

        if (kind === 'reactivate') {
            return {
                title: 'Reactivate this agency?',
                description: `“${agency.name}” and its open job posts return to the public site.`,
                consequences: [
                    `${agency.staff} of ${agency.seats} staff seats will be in use.`,
                    'Its staff can post and edit jobs again.',
                ],
                confirmLabel: 'Reactivate',
                destructive: false,
                testId: 'confirm-agency-reactivate',
            };
        }

        if (kind === 'archive') {
            return {
                title: 'Archive this agency?',
                description: `“${agency.name}” disappears from every list and the public site straight away.`,
                consequences: [
                    `${agency.posts} job posts stay attached and keep the status they already have.`,
                    'Its staff can’t post or edit jobs while it is archived.',
                    'Restore it at any time from the Archived filter.',
                ],
                confirmLabel: 'Archive',
                destructive: true,
                testId: 'confirm-agency-archive',
            };
        }

        return {
            title: 'Restore this agency?',
            description: `“${agency.name}” returns to every list and picker.`,
            consequences: [
                `It will show ${agency.staff} of ${agency.seats} staff seats in use.`,
                `${agency.posts} job posts need no change of their own.`,
            ],
            confirmLabel: 'Restore',
            destructive: false,
            testId: 'confirm-agency-restore',
        };
    }

    function rowMenu(agency: SystemAgencyRow) {
        const actions = [
            {
                label: 'View details',
                icon: Eye,
                testId: 'menu-view-agency',
                onSelect: () => router.get(agencyShow(agency.id).url),
            },
        ];

        if (agency.status === 'archived') {
            actions.push({
                label: 'Restore agency',
                icon: ArchiveRestore,
                testId: 'menu-restore-agency',
                onSelect: () => setPending({ kind: 'restore', agency }),
            });
        } else {
            actions.push(
                agency.status === 'suspended'
                    ? {
                          label: 'Reactivate agency',
                          icon: Play,
                          testId: 'menu-reactivate-agency',
                          onSelect: () =>
                              setPending({ kind: 'reactivate', agency }),
                      }
                    : {
                          label: 'Suspend agency',
                          icon: Pause,
                          testId: 'menu-suspend-agency',
                          onSelect: () =>
                              setPending({ kind: 'suspend', agency }),
                      },
                {
                    label: 'Archive agency',
                    icon: Archive,
                    testId: 'menu-archive-agency',
                    onSelect: () => setPending({ kind: 'archive', agency }),
                },
            );
        }

        return <SystemRowMenu actions={actions} />;
    }

    const columns: Column<SystemAgencyRow>[] = [
        {
            key: 'select',
            header: 'Select',
            width: '84px',
            headerClassName: 'px-3',
            cell: (agency) => (
                <Checkbox
                    checked={selection.isSelected(String(agency.id))}
                    onCheckedChange={() => selection.toggle(String(agency.id))}
                    aria-label={`Select ${agency.name}`}
                    data-testid={`checkbox-agency-${agency.id}`}
                />
            ),
        },
        {
            key: 'agency',
            header: 'Agency',
            cell: (agency) => (
                <div className="flex min-w-0 items-center gap-3">
                    <AgencyLogo
                        logoUrl={agency.logoUrl}
                        name={agency.name}
                        className="inline-flex size-10 shrink-0 items-center justify-center rounded-lg bg-[#102A43] [&_svg]:size-5"
                    />
                    <div className="min-w-0">
                        <Link
                            href={agencyShow(agency.id)}
                            data-testid={`link-agency-${agency.id}`}
                            className="block truncate text-[15px] font-medium text-[#102A43]! transition-colors hover:text-[#1F6F66]! focus-visible:ring-2 focus-visible:ring-[var(--teal)]/40 focus-visible:outline-none"
                        >
                            {agency.name}
                        </Link>
                        <span className="block truncate text-xs text-[#5D7180]">
                            {agency.city} · /{agency.slug}
                        </span>
                    </div>
                </div>
            ),
        },
        {
            key: 'pathway',
            header: 'Pathway',
            width: '130px',
            cell: (agency) => <PathwayBadge pathway={agency.pathway} />,
        },
        {
            key: 'licence',
            header: 'DMW licence',
            width: '150px',
            cell: (agency) => (
                <span className="text-sm text-[#17334B] tabular-nums">
                    {agency.licence}
                </span>
            ),
        },
        {
            key: 'staff',
            header: 'Staff seats',
            width: '170px',
            cell: (agency) => (
                <SeatMeter
                    used={agency.staff}
                    limit={agency.seats}
                    data-testid={`seat-meter-${agency.id}`}
                />
            ),
        },
        {
            key: 'posts',
            header: 'Job posts',
            width: '110px',
            align: 'right',
            cell: (agency) => (
                <span className="text-sm font-medium text-[var(--navy)] tabular-nums">
                    {agency.posts}
                </span>
            ),
        },
        {
            key: 'status',
            header: 'Status',
            width: '130px',
            cell: (agency) => (
                <StatusPill
                    tone={STATUS_TONE[agency.status]}
                    dot
                    data-testid={`status-agency-${agency.id}`}
                >
                    {STATUS_LABELS[agency.status]}
                </StatusPill>
            ),
        },
    ];

    const copy = pending ? dialogCopy(pending) : null;

    return (
        <>
            <Head title="Agencies" />

            <SystemPage>
                <SystemPageHeader
                    title="Agencies"
                    subtitle="Every licensed Agency on the platform, with its staff seats and job posts."
                    action={{
                        label: 'Add agency',
                        href: agencyCreate(),
                        testId: 'button-agency-add',
                    }}
                    data-testid="header-agencies"
                />

                <KpiGrid>
                    <KpiCard
                        label="Agencies"
                        value={kpis?.total ?? 0}
                        loading={!kpis}
                        caption="Active and suspended"
                        icon={Building2}
                        tone="blue"
                        data-testid="kpi-agencies"
                    />
                    <KpiCard
                        label="Verified"
                        value={kpis?.verified ?? 0}
                        loading={!kpis}
                        caption="Licence confirmed"
                        icon={ShieldCheck}
                        tone="emerald"
                        data-testid="kpi-agencies-verified"
                    />
                    <KpiCard
                        label="Suspended"
                        value={kpis?.suspended ?? 0}
                        loading={!kpis}
                        caption="Hidden from the public site"
                        icon={ShieldAlert}
                        tone="amber"
                        data-testid="kpi-agencies-suspended"
                    />
                    <KpiCard
                        label="Staff seats"
                        value={`${kpis?.seatsUsed ?? 0} / ${kpis?.seatsLimit ?? 0}`}
                        loading={!kpis}
                        caption="Seats in use across all Agencies"
                        icon={Users}
                        tone="teal"
                        data-testid="kpi-agencies-seats"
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
                        {status !== 'current' && (
                            <FilterChip
                                label="Status"
                                value={STATUS_LABELS[status]}
                                onRemove={() =>
                                    table.setFilter('status', 'current')
                                }
                                testId="chip-status"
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

                <DataTable<SystemAgencyRow>
                    columns={columns}
                    data={rows.data}
                    loading={table.loading}
                    getRowId={(agency) => String(agency.id)}
                    getRowTestId={(agency) => `row-agency-${agency.id}`}
                    getRowAccent={(agency) => ACCENT[agency.status]}
                    renderRowActions={rowMenu}
                    toolbar={
                        <DataTableToolbar data-testid="agencies-table-toolbar">
                            <BulkBar
                                count={selection.count}
                                label="agencies"
                                onClear={selection.clear}
                            >
                                <Button
                                    variant="secondary"
                                    size="sm"
                                    onClick={selectAllOnPage}
                                    data-testid="button-bulk-select-all"
                                >
                                    Select this page
                                </Button>
                                <Button
                                    variant="primary"
                                    size="sm"
                                    onClick={() =>
                                        setPending({
                                            kind: 'bulk-archive',
                                            agencies: rows.data.filter(
                                                (agency) =>
                                                    selection.isSelected(
                                                        String(agency.id),
                                                    ),
                                            ),
                                        })
                                    }
                                    data-testid="button-bulk-archive"
                                >
                                    <Archive
                                        className="size-4"
                                        aria-hidden="true"
                                    />
                                    Archive selected
                                </Button>
                            </BulkBar>

                            <DataTableField
                                label="Search"
                                htmlFor="filter-agency-search"
                                className="flex-[2_1_300px]"
                            >
                                <DataTableSearch
                                    id="filter-agency-search"
                                    value={q}
                                    onChange={(value) =>
                                        table.setFilter('q', value || null)
                                    }
                                    placeholder="Search Agencies by name, licence or city…"
                                    className="w-full"
                                    data-testid="input-search-agencies"
                                />
                            </DataTableField>
                            <DataTableField
                                label="Pathway"
                                htmlFor="filter-agency-pathway"
                            >
                                <DataTableSelect<PathwayFilter>
                                    id="filter-agency-pathway"
                                    value={pathway}
                                    onValueChange={(value) =>
                                        table.setFilter(
                                            'pathway',
                                            value === 'all' ? null : value,
                                        )
                                    }
                                    options={PATHWAY_OPTIONS}
                                    ariaLabel="Filter by pathway"
                                    data-testid="select-agency-pathway"
                                />
                            </DataTableField>
                            <DataTableField
                                label="Status"
                                htmlFor="filter-agency-status"
                            >
                                <DataTableSelect<StatusFilter>
                                    id="filter-agency-status"
                                    value={status}
                                    onValueChange={(value) =>
                                        table.setFilter('status', value)
                                    }
                                    options={STATUS_OPTIONS}
                                    ariaLabel="Filter by status"
                                    data-testid="select-agency-status"
                                />
                            </DataTableField>
                            <DataTableField
                                label="Sort by"
                                htmlFor="filter-agency-sort"
                            >
                                <DataTableSelect<SortKey>
                                    id="filter-agency-sort"
                                    value={table.values.sort}
                                    onValueChange={(value) =>
                                        table.setFilter('sort', value)
                                    }
                                    options={SORT_OPTIONS}
                                    ariaLabel="Sort Agencies"
                                    data-testid="select-agency-sort"
                                />
                            </DataTableField>
                            <DataTableRefreshButton
                                onClick={resetFilters}
                                data-testid="button-refresh-agencies"
                            />
                        </DataTableToolbar>
                    }
                    pagination={{
                        page: table.page,
                        totalPages: rows.meta?.last_page ?? 1,
                        onPageChange: (next) => {
                            selection.clear();
                            table.setPage(next);
                        },
                        alwaysShow: true,
                        label: 'Agencies pagination',
                        testIdPrefix: 'agencies-pagination',
                    }}
                    emptyState={
                        <DashboardEmptyState
                            icon={isFiltered ? SearchX : Building2}
                            title={
                                isFiltered
                                    ? 'No Agencies match your filters'
                                    : 'No Agencies yet'
                            }
                            message={
                                isFiltered
                                    ? 'Try a different name, pathway or status.'
                                    : 'Add the first Agency to start posting jobs.'
                            }
                            onReset={isFiltered ? resetFilters : undefined}
                        />
                    }
                    data-testid="table-agencies"
                />
            </SystemPage>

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
                    data-testid={copy.testId}
                    onConfirm={confirmPending}
                    busy={saving}
                />
            )}
        </>
    );
}

SystemAgencies.layout = {
    breadcrumbs: [
        {
            title: 'Agencies',
            href: system.agencies(),
        },
    ],
};
