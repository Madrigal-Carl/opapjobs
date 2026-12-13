import { Head, Link } from '@inertiajs/react';
import {
    Archive,
    Building2,
    CalendarDays,
    ChevronRight,
    Eye,
    History,
    Info,
    Layers,
    SearchX,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { StatusPill } from '@/components/dashboard/badges';
import type { StatusPillTone } from '@/components/dashboard/badges';
import {
    DataTable,
    DataTableField,
    DataTableRefreshButton,
    DataTableSearch,
    DataTableSelect,
    DataTableToolbar,
} from '@/components/dashboard/data-table';
import type { Column } from '@/components/dashboard/data-table';
import { DashboardEmptyState } from '@/components/dashboard/empty-state';
import { FilterChip } from '@/components/dashboard/filter-chip';
import { KpiCard, KpiGrid } from '@/components/system/system-kpi-card';
import { DashboardPage } from '@/components/dashboard/page';
import {
    ModalCancel,
    ModalCaption,
    ModalPerson,
    ModalPill,
} from '@/components/modal';
import { EntitySheet } from '@/components/system/entity-sheet';
import { show as agencyShow } from '@/routes/dashboard/system/agencies';
import { show as applicantShow } from '@/routes/dashboard/system/applicants';
import { show as jobPostShow } from '@/routes/dashboard/system/job-posts';
import { PageHeader } from '@/components/dashboard/page-header';
import { SystemRowMenu } from '@/components/system/system-row-menu';
import { useSystemState } from '@/data/system/store';
import * as system from '@/routes/dashboard/system';
import type {
    AuditChange,
    AuditEntry,
    AuditSubjectType,
    UserRole,
} from '@/data/system/types';
import { useResetPageOnChange, useUrlState } from '@/hooks/use-url-state';
import { AUDIT_ACTION_META, auditActionLabel } from '@/data/system/helpers';

/**
 * Audit log (§4.11).
 *
 * The one screen in the Super Admin console that is purely a record: every
 * mutation elsewhere writes an `AuditEntry` inside `commitSystemChange`,
 * and this page only reads `state.audit` — it is never itself an actor.
 * The table stays terse (who, what, which record, the first field-level
 * changes); the full field-by-field diff lives in the right-hand sheet.
 */

const PER_PAGE = 10;

/** Console verb labels for the actions the store writes, past tense. */

const ROLE_LABELS: Record<UserRole, string> = {
    superadmin: 'Super Admin',
    admin: 'Agency admin',
    agency: 'Agency staff',
    applicant: 'Applicant',
};

/** Neutral display labels for every `AuditSubjectType` (§6.1). */
const SUBJECT_LABELS: Record<AuditSubjectType, string> = {
    agency: 'Agency',
    user: 'Account',
    job_post: 'Job post',
    application: 'Application',
    applicant: 'Applicant',
    review: 'Agency review',
    category: 'Category',
    subcategory: 'Subcategory',
    option: 'Option list',
    form_field: 'Form field',
    custom_field: 'Custom field',
    content: 'Site content',
    settings: 'Settings',
};

const eventDate = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
});

const eventTime = new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
});

const dayFormat = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
});

const timeFormat = new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
});

const eventStamp = new Intl.DateTimeFormat('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
});

function actionTone(action: string): StatusPillTone {
    return AUDIT_ACTION_META[action]?.tone ?? 'neutral';
}

/** Null and blank values read as an em dash in every diff. */
function formatValue(value: string | number | boolean | null): string {
    if (value === null || value === '') {
        return '—';
    }

    if (typeof value === 'boolean') {
        return value ? 'Yes' : 'No';
    }

    return String(value);
}

function changeTitle(change: AuditChange): string {
    return `${change.field}: ${formatValue(change.from)} → ${formatValue(change.to)}`;
}

/**
 * The console screen a subject type belongs to, for the optional
 * cross-link in the detail sheet. Two types return `null` so the
 * cross-link is omitted rather than rendered dead: `option` has no
 * dedicated route, and `settings` has no console screen at all —
 * account-level settings live with the signed-in user, so there is
 * nothing on this side to open.
 */
function subjectScreen(
    type: AuditSubjectType,
): { name: string; href: string } | null {
    switch (type) {
        case 'agency':
            return { name: 'Agencies', href: system.agencies().url };
        case 'user':
            return { name: 'Accounts', href: system.accounts().url };
        case 'job_post':
            return { name: 'Job posts', href: system.jobPosts().url };
        case 'application':
            return { name: 'Applications', href: system.applications().url };
        case 'applicant':
            return { name: 'Applicants', href: system.applicants().url };
        case 'review':
            return { name: 'Reviews', href: system.reviews().url };
        case 'category':
        case 'subcategory':
            return { name: 'Categories', href: system.categories().url };
        case 'form_field':
        case 'custom_field':
            return { name: 'Fields', href: system.fields().url };
        case 'content':
            return { name: 'Site content', href: system.content().url };
        case 'settings':
        case 'option':
            return null;
    }
}

/** True when the entry's actor no longer resolves against `state.accounts`. */
function actorName(
    accounts: Map<number, { name: string }>,
    actorUserId: number,
): string {
    return accounts.get(actorUserId)?.name ?? 'Unknown actor';
}

/** Where "Open …" on an entry's subject card goes: the record, else its list. */
function subjectLink(
    entry: AuditEntry,
): { label: string; href: string } | null {
    const noun = SUBJECT_LABELS[entry.subjectType].toLowerCase();

    switch (entry.subjectType) {
        case 'agency':
            return {
                label: `Open ${noun}`,
                href: agencyShow({ agency: entry.subjectId }).url,
            };
        case 'job_post':
            return {
                label: `Open ${noun}`,
                href: jobPostShow({ jobPost: entry.subjectId }).url,
            };
        case 'applicant':
            return {
                label: `Open ${noun}`,
                href: applicantShow({ applicant: entry.subjectId }).url,
            };
    }

    const screen = subjectScreen(entry.subjectType);

    return screen ? { label: `Open ${screen.name}`, href: screen.href } : null;
}

const relativeTime = new Intl.RelativeTimeFormat('en-US', { numeric: 'auto' });

/** "2 hours ago", "yesterday", "3 weeks ago". */
function timeAgo(iso: string): string {
    const seconds = (new Date(iso).getTime() - Date.now()) / 1000;
    const steps: [Intl.RelativeTimeFormatUnit, number][] = [
        ['year', 31_536_000],
        ['month', 2_592_000],
        ['week', 604_800],
        ['day', 86_400],
        ['hour', 3_600],
        ['minute', 60],
    ];

    for (const [unit, size] of steps) {
        if (Math.abs(seconds) >= size) {
            return relativeTime.format(Math.round(seconds / size), unit);
        }
    }

    return 'just now';
}

const VALUE_CHIP =
    'inline-block max-w-full rounded-lg px-2.5 py-1 [overflow-wrap:anywhere]';

/** The read-only details modal for one audit entry. */
function AuditDetailSheet({
    entry,
    actor,
    onClose,
}: {
    entry: AuditEntry;
    actor: { name: string; role: UserRole } | undefined;
    onClose: () => void;
}) {
    const link = subjectLink(entry);
    const SubjectIcon = entry.subjectType === 'agency' ? Building2 : Layers;
    const subject = SUBJECT_LABELS[entry.subjectType];
    const action = auditActionLabel(entry.action).toLowerCase();
    const count = entry.changes.length;

    return (
        <EntitySheet
            open
            onOpenChange={(open) => {
                if (!open) {
                    onClose();
                }
            }}
            tone="navy"
            icon={Info}
            width={640}
            title={`${subject} ${action}`}
            description={`${entry.subjectLabel} was ${action}. Entries are never edited.`}
            data-testid="sheet-audit-entry"
            footer={
                <ModalCancel onClick={onClose} data-testid="audit-close">
                    Close
                </ModalCancel>
            }
        >
            <ModalPerson
                name={actor?.name ?? 'Unknown actor'}
                badge={
                    actor ? (
                        <ModalPill tone="navy">
                            {ROLE_LABELS[actor.role]}
                        </ModalPill>
                    ) : undefined
                }
                aside={
                    <div className="shrink-0 text-right">
                        <div className="font-semibold text-[#17334B]">
                            {dayFormat.format(new Date(entry.createdAt))}
                        </div>
                        <div className="text-sm text-[#5D7180]">
                            {timeFormat.format(new Date(entry.createdAt))} ·{' '}
                            {timeAgo(entry.createdAt)}
                        </div>
                    </div>
                }
            />

            <div>
                <ModalCaption>Subject</ModalCaption>
                <div className="flex items-center gap-3.5 rounded-xl border border-[#DBE3E5] bg-white px-4 py-3.5">
                    <span
                        aria-hidden="true"
                        className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[#EEF8F7] text-[#1F6F66]"
                    >
                        <SubjectIcon className="size-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                        <span className="block font-bold [overflow-wrap:anywhere] text-[#102A43]">
                            {entry.subjectLabel}
                        </span>
                        <span className="block text-sm text-[#5D7180]">
                            {subject} · #{entry.subjectId}
                        </span>
                    </span>
                    {link && (
                        <Link
                            href={link.href}
                            className="inline-flex shrink-0 items-center gap-1 rounded-sm font-semibold text-[#1F6F66]! underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:ring-[var(--teal)]/40 focus-visible:outline-none"
                            data-testid="link-audit-screen"
                        >
                            {link.label}
                            <ChevronRight
                                className="size-4"
                                aria-hidden="true"
                            />
                        </Link>
                    )}
                </div>
            </div>

            <div>
                <ModalCaption>
                    What changed · {count} {count === 1 ? 'field' : 'fields'}
                </ModalCaption>
                {count === 0 ? (
                    <p className="m-0 text-[15px] text-[#5D7180]">
                        This entry recorded no field-level changes.
                    </p>
                ) : (
                    <div className="overflow-hidden rounded-xl border border-[#E6ECEE]">
                        <table className="w-full border-collapse text-[15px]">
                            <thead>
                                <tr>
                                    {['Field', 'Before', 'After'].map(
                                        (heading) => (
                                            <th
                                                key={heading}
                                                scope="col"
                                                className="border-b border-[#E6ECEE] bg-[#F9FBFB] px-4 py-2.5 text-left text-[13px] font-bold tracking-[0.06em] text-[#5D7180] uppercase"
                                            >
                                                {heading}
                                            </th>
                                        ),
                                    )}
                                </tr>
                            </thead>
                            <tbody>
                                {entry.changes.map((change, index) => (
                                    <tr
                                        key={`${change.field}-${index}`}
                                        className="[&+tr>*]:border-t [&+tr>*]:border-[#E6ECEE]"
                                    >
                                        <th
                                            scope="row"
                                            className="w-[30%] px-4 py-3 text-left align-middle font-semibold text-[#102A43]"
                                        >
                                            {change.field}
                                        </th>
                                        <td className="px-4 py-3 align-middle">
                                            <span
                                                className={`${VALUE_CHIP} bg-[#FDECEA] text-[#8A1C12] line-through`}
                                            >
                                                {formatValue(change.from)}
                                            </span>
                                        </td>
                                        <td className="px-4 py-3 align-middle">
                                            <span
                                                className={`${VALUE_CHIP} bg-[#E6F4F2] font-semibold text-[#145A53]`}
                                            >
                                                {formatValue(change.to)}
                                            </span>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            <div className="flex flex-wrap gap-x-6 gap-y-2 border-t border-[#E6ECEE] pt-4 text-sm text-[#5D7180]">
                <span>
                    IP address{' '}
                    <span className="font-mono text-[#17334B]">
                        {entry.ipAddress}
                    </span>
                </span>
                <span>
                    Entry{' '}
                    <span className="font-mono text-[#17334B]">
                        #{entry.id}
                    </span>
                </span>
            </div>
        </EntitySheet>
    );
}

function AuditRowMenu({
    entry,
    onView,
}: {
    entry: AuditEntry;
    onView: () => void;
}) {
    return (
        <SystemRowMenu
            label={`Actions for ${entry.subjectLabel}`}
            testId={`row-menu-audit-${entry.id}`}
            actions={[
                {
                    label: 'View details',
                    icon: Eye,
                    onSelect: onView,
                    testId: 'menu-view-audit',
                },
            ]}
        />
    );
}

export default function SystemAuditLog() {
    const state = useSystemState();

    const [search, setSearch] = useUrlState('q', '');
    const [actionFilter, setActionFilter] = useUrlState('action', 'all');
    const [subjectFilter, setSubjectFilter] = useUrlState<
        AuditSubjectType | 'all'
    >('subject', 'all');
    const [page, setPage] = useUrlState('page', 1);
    const [selected, setSelected] = useState<AuditEntry | null>(null);

    const accountsById = useMemo(
        () => new Map(state.accounts.map((account) => [account.id, account])),
        [state.accounts],
    );

    // Newest first — the store prepends new entries, but a stable sort
    // keeps the order correct however the array arrives.
    const sorted = useMemo(
        () =>
            [...state.audit].sort((a, b) =>
                b.createdAt.localeCompare(a.createdAt),
            ),
        [state.audit],
    );

    // Filter options are derived from the data, so the toolbar never
    // offers an action or subject type that matches nothing.
    const actionOptions = useMemo(
        () => [
            { value: 'all', label: 'All actions' },
            ...Array.from(new Set(sorted.map((entry) => entry.action))).map(
                (action) => ({
                    value: action,
                    label: auditActionLabel(action),
                }),
            ),
        ],
        [sorted],
    );

    const subjectOptions = useMemo(
        () => [
            { value: 'all' as const, label: 'All subjects' },
            ...Array.from(
                new Set(sorted.map((entry) => entry.subjectType)),
            ).map((type) => ({ value: type, label: SUBJECT_LABELS[type] })),
        ],
        [sorted],
    );

    const filtered = useMemo(() => {
        const needle = search.trim().toLowerCase();

        return sorted.filter((entry) => {
            if (actionFilter !== 'all' && entry.action !== actionFilter) {
                return false;
            }

            if (
                subjectFilter !== 'all' &&
                entry.subjectType !== subjectFilter
            ) {
                return false;
            }

            if (needle === '') {
                return true;
            }

            return [
                actorName(accountsById, entry.actorUserId),
                entry.subjectLabel,
                entry.action,
                auditActionLabel(entry.action),
                SUBJECT_LABELS[entry.subjectType],
                ...entry.changes.map((change) => change.field),
            ].some((value) => value.toLowerCase().includes(needle));
        });
    }, [sorted, accountsById, search, actionFilter, subjectFilter]);

    const kpis = useMemo(
        () => ({
            total: sorted.length,
            today: sorted.filter(
                (entry) =>
                    new Date(entry.createdAt).toDateString() ===
                    new Date().toDateString(),
            ).length,
            archives: sorted.filter((entry) => entry.action === 'archive')
                .length,
            updates: sorted.filter((entry) =>
                ['update', 'edit', 'rename'].includes(entry.action),
            ).length,
        }),
        [sorted],
    );

    const isFiltered =
        search.trim() !== '' ||
        actionFilter !== 'all' ||
        subjectFilter !== 'all';

    const totalPages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
    const currentPage = Math.min(page, totalPages);
    const pageRows = filtered.slice(
        (currentPage - 1) * PER_PAGE,
        currentPage * PER_PAGE,
    );

    useResetPageOnChange([search, actionFilter, subjectFilter], setPage);

    function resetFilters() {
        setSearch('');
        setActionFilter('all');
        setSubjectFilter('all');
        setPage(1);
    }

    const columns = useMemo<Column<AuditEntry>[]>(
        () => [
            {
                key: 'when',
                header: 'When',
                width: '13%',
                className: 'whitespace-nowrap',
                cell: (entry) => {
                    const date = new Date(entry.createdAt);

                    return (
                        <span className="block" title={eventStamp.format(date)}>
                            <span className="block text-[15px] text-[#17334B]">
                                {eventDate.format(date)}
                            </span>
                            <span className="block text-xs text-[var(--slate)]">
                                {eventTime.format(date)}
                            </span>
                        </span>
                    );
                },
            },
            {
                key: 'actor',
                header: 'Actor',
                width: '16%',
                cell: (entry) => {
                    const actor = accountsById.get(entry.actorUserId);

                    return actor === undefined ? (
                        <span className="text-[var(--slate)]">
                            Unknown actor
                        </span>
                    ) : (
                        <span className="block">
                            <span className="block max-w-[14rem] truncate text-[15px] text-[#17334B]">
                                {actor.name}
                            </span>
                            <span className="block text-xs text-[#5D7180]">
                                {ROLE_LABELS[actor.role]}
                            </span>
                        </span>
                    );
                },
            },
            {
                key: 'action',
                header: 'Action',
                width: '12%',
                cell: (entry) => (
                    <StatusPill tone={actionTone(entry.action)}>
                        {auditActionLabel(entry.action)}
                    </StatusPill>
                ),
            },
            {
                key: 'subject',
                header: 'Subject',
                width: '24%',
                cell: (entry) => (
                    <span className="flex flex-col">
                        <span className="text-[15px] text-[#17334B]">
                            {SUBJECT_LABELS[entry.subjectType]}
                        </span>
                        <span
                            className="block max-w-[18rem] truncate text-xs text-[#5D7180]"
                            title={entry.subjectLabel}
                        >
                            {entry.subjectLabel} · #{entry.subjectId}
                        </span>
                    </span>
                ),
            },
            {
                key: 'changes',
                header: 'Changes',
                cell: (entry) => {
                    if (entry.changes.length === 0) {
                        return <span className="text-[var(--slate)]">—</span>;
                    }

                    const shown = entry.changes.slice(0, 2);
                    const hidden = entry.changes.length - shown.length;

                    return (
                        <span
                            className="block max-w-[26rem] truncate text-sm text-[#17334B]"
                            title={entry.changes.map(changeTitle).join(' · ')}
                        >
                            {shown.map((change, index) => (
                                <span key={index}>
                                    {index > 0 && ' · '}
                                    {change.field}:{' '}
                                    <s>{formatValue(change.from)}</s> →{' '}
                                    {formatValue(change.to)}
                                </span>
                            ))}
                            {hidden > 0 && (
                                <span className="ml-1 font-medium text-[var(--navy)]">
                                    +{hidden} more
                                </span>
                            )}
                        </span>
                    );
                },
            },
        ],
        [accountsById],
    );

    return (
        <>
            <Head title="Audit log" />

            <DashboardPage>
                <PageHeader
                    title="Audit log"
                    subtitle="Every change made from the console — who did it, when, and what changed."
                    data-testid="header-audit-log"
                />

                <KpiGrid>
                    <KpiCard
                        label="Entries"
                        value={kpis.total}
                        caption="All recorded changes"
                        icon={History}
                        tone="blue"
                        data-testid="kpi-audit-total"
                    />
                    <KpiCard
                        label="Today"
                        value={kpis.today}
                        caption="Changes since midnight"
                        icon={CalendarDays}
                        tone="teal"
                        data-testid="kpi-audit-today"
                    />
                    <KpiCard
                        label="Archives"
                        value={kpis.archives}
                        caption="Records archived"
                        icon={Archive}
                        tone="amber"
                        data-testid="kpi-audit-archives"
                    />
                    <KpiCard
                        label="Updates"
                        value={kpis.updates}
                        caption="Records edited"
                        icon={Layers}
                        tone="violet"
                        data-testid="kpi-audit-updates"
                    />
                </KpiGrid>

                <DataTable<AuditEntry>
                    columns={columns}
                    data={pageRows}
                    getRowId={(entry) => entry.id}
                    getRowTestId={(entry) => `row-audit-${entry.id}`}
                    onRowClick={(entry) => setSelected(entry)}
                    renderRowActions={(entry) => (
                        /* The menu sits inside a clickable row; swallow its
                           events so opening it never also opens the sheet. */
                        <span
                            className="inline-block"
                            onClick={(event) => event.stopPropagation()}
                            onKeyDown={(event) => event.stopPropagation()}
                        >
                            <AuditRowMenu
                                entry={entry}
                                onView={() => setSelected(entry)}
                            />
                        </span>
                    )}
                    toolbar={
                        <>
                            <DataTableToolbar data-testid="toolbar-audit">
                                <DataTableField
                                    label="Search"
                                    htmlFor="filter-audit-search"
                                    className="flex-[2_1_300px]"
                                >
                                    <DataTableSearch
                                        id="filter-audit-search"
                                        value={search}
                                        onChange={setSearch}
                                        placeholder="Search actor or subject"
                                        className="w-full"
                                        data-testid="input-search-audit"
                                    />
                                </DataTableField>
                                <DataTableField
                                    label="Action"
                                    htmlFor="filter-audit-action"
                                >
                                    <DataTableSelect
                                        id="filter-audit-action"
                                        value={actionFilter}
                                        onValueChange={setActionFilter}
                                        options={actionOptions}
                                        ariaLabel="Filter by action"
                                        data-testid="select-audit-action"
                                    />
                                </DataTableField>
                                <DataTableField
                                    label="Subject type"
                                    htmlFor="filter-audit-subject"
                                >
                                    <DataTableSelect<AuditSubjectType | 'all'>
                                        id="filter-audit-subject"
                                        value={subjectFilter}
                                        onValueChange={setSubjectFilter}
                                        options={subjectOptions}
                                        ariaLabel="Filter by subject type"
                                        data-testid="select-audit-subject"
                                    />
                                </DataTableField>
                                <DataTableRefreshButton
                                    onClick={resetFilters}
                                    data-testid="button-refresh-audit"
                                />
                            </DataTableToolbar>

                            {isFiltered && (
                                <div className="flex flex-wrap items-center gap-2 border-b border-[var(--line)] px-5 py-3">
                                    {search.trim() !== '' && (
                                        <FilterChip
                                            label="Search"
                                            value={search.trim()}
                                            onRemove={() => setSearch('')}
                                            testId="chip-audit-search"
                                        />
                                    )}
                                    {actionFilter !== 'all' && (
                                        <FilterChip
                                            label="Action"
                                            value={auditActionLabel(
                                                actionFilter,
                                            )}
                                            onRemove={() =>
                                                setActionFilter('all')
                                            }
                                            testId="chip-audit-action"
                                        />
                                    )}
                                    {subjectFilter !== 'all' && (
                                        <FilterChip
                                            label="Subject"
                                            value={
                                                SUBJECT_LABELS[subjectFilter]
                                            }
                                            onRemove={() =>
                                                setSubjectFilter('all')
                                            }
                                            testId="chip-audit-subject"
                                        />
                                    )}
                                </div>
                            )}
                        </>
                    }
                    pagination={{
                        page: currentPage,
                        totalPages,
                        onPageChange: setPage,
                        alwaysShow: true,
                        label: 'Audit log pagination',
                        testIdPrefix: 'audit-pagination',
                    }}
                    emptyState={
                        <DashboardEmptyState
                            icon={isFiltered ? SearchX : History}
                            title={
                                isFiltered
                                    ? 'No entries match your filters'
                                    : 'No audit entries yet'
                            }
                            message={
                                isFiltered
                                    ? 'Try a different actor, action or subject type.'
                                    : 'Every change saved in this console will be recorded here.'
                            }
                            onReset={isFiltered ? resetFilters : undefined}
                        />
                    }
                    data-testid="table-audit"
                />
            </DashboardPage>

            {selected && (
                <AuditDetailSheet
                    entry={selected}
                    actor={accountsById.get(selected.actorUserId)}
                    onClose={() => setSelected(null)}
                />
            )}
        </>
    );
}

SystemAuditLog.layout = {
    breadcrumbs: [
        {
            title: 'Audit log',
            href: system.auditLog(),
        },
    ],
};
