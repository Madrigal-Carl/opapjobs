import { Head, Link } from '@inertiajs/react';
import {
    ChevronRight,
    Download,
    Eye,
    History,
    Info,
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
import { DashboardPage } from '@/components/dashboard/page';
import { PageHeader } from '@/components/dashboard/page-header';
import { rowIconButtonClasses } from '@/components/dashboard/row-icon-button';
import {
    ModalCancel,
    ModalCaption,
    ModalDetails,
    ModalPerson,
} from '@/components/modal';
import { EntitySheet } from '@/components/system/entity-sheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useServerTable } from '@/hooks/use-server-table';
import * as system from '@/routes/dashboard/system';
import { exportMethod as exportAuditLog } from '@/routes/dashboard/system/audit-log';
import type { Paginated } from '@/types/pagination';
import type {
    SystemAuditLogFilters as Filters,
    SystemAuditLogRow,
} from '@/types/system-audit-log';

/** Audit log: who changed what, and when. Read only. */

const DEFAULT_FILTERS: Filters = {
    q: null,
    subject: 'all',
    action: 'all',
    from: null,
    to: null,
};
const TABLE_PROPS = ['entries', 'filters'];

const GROUP_TONE: Record<SystemAuditLogRow['action_group'], StatusPillTone> = {
    added: 'teal',
    edited: 'neutral',
    status: 'blue',
    archived: 'warning',
    other: 'neutral',
    sign_ins: 'neutral',
    views: 'neutral',
};

const ACTION_OPTIONS: { value: Filters['action']; label: string }[] = [
    { value: 'all', label: 'All changes' },
    { value: 'added', label: 'Added' },
    { value: 'edited', label: 'Edited' },
    { value: 'status', label: 'Status changes' },
    { value: 'archived', label: 'Archived or restored' },
    { value: 'other', label: 'Security and downloads' },
    { value: 'sign_ins', label: 'Sign-ins' },
    { value: 'views', label: 'Opened profiles and files' },
];

const SUBJECT_OPTIONS: { value: Filters['subject']; label: string }[] = [
    { value: 'all', label: 'All records' },
    { value: 'account', label: 'Accounts' },
    { value: 'agency', label: 'Agencies' },
    { value: 'job_post', label: 'Job posts' },
    { value: 'application', label: 'Applications' },
    { value: 'interview', label: 'Interviews' },
    { value: 'review', label: 'Reviews' },
    { value: 'category', label: 'Categories' },
    { value: 'subcategory', label: 'Subcategories' },
    { value: 'contact_message', label: 'Contact Us messages' },
];

// Manila time, so the times agree with the date filter wherever this is opened.
const entryDate = new Intl.DateTimeFormat('en-US', {
    dateStyle: 'medium',
    timeZone: 'Asia/Manila',
});
const entryTime = new Intl.DateTimeFormat('en-US', {
    timeStyle: 'short',
    timeZone: 'Asia/Manila',
});

type Subject = NonNullable<SystemAuditLogRow['subject']>;

function subjectName(subject: Subject): string {
    return subject.name ?? `No longer available · #${subject.id}`;
}

function changeText(change: SystemAuditLogRow['changes'][number]): string {
    const to = change.to ?? 'Empty';

    return change.from === null ? to : `${change.from} to ${to}`;
}

/** The read-only details of one entry. */
function AuditDetailSheet({
    entry,
    onClose,
}: {
    entry: SystemAuditLogRow;
    onClose: () => void;
}) {
    const created = new Date(entry.created_at);
    const { subject } = entry;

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
            title={entry.action}
            description="Entries can’t be edited or deleted."
            data-testid="sheet-audit-entry"
            footer={
                <ModalCancel onClick={onClose} data-testid="audit-close">
                    Close
                </ModalCancel>
            }
        >
            <ModalPerson name={entry.actor.name} subtitle={entry.actor.role} />

            <ModalDetails
                labelWidth={120}
                rows={[
                    {
                        label: 'When',
                        value: `${entryDate.format(created)} · ${entryTime.format(created)}`,
                    },
                    ...(subject
                        ? [
                              {
                                  label: subject.type,
                                  value: (
                                      <>
                                          {subjectName(subject)}
                                          {subject.url && (
                                              <Link
                                                  href={subject.url}
                                                  className="flex min-h-11 w-fit items-center gap-1 font-semibold text-[var(--teal-ink)]! underline-offset-2 hover:underline"
                                                  data-testid="link-audit-subject"
                                              >
                                                  Open
                                                  <span className="sr-only">
                                                      {subjectName(subject)}
                                                  </span>
                                                  <ChevronRight
                                                      className="size-4"
                                                      aria-hidden="true"
                                                  />
                                              </Link>
                                          )}
                                      </>
                                  ),
                              },
                          ]
                        : []),
                    {
                        label: 'IP address',
                        value: entry.ip_address ?? 'Not recorded',
                    },
                ]}
            />

            {entry.changes.length > 0 && (
                <div>
                    <ModalCaption>What changed</ModalCaption>
                    <ul className="m-0 list-none overflow-hidden rounded-xl border border-[#E6ECEE] p-0">
                        {entry.changes.map((change) => (
                            <li
                                key={change.label}
                                className="border-t border-[#E6ECEE] px-4 py-3 text-[15px] leading-normal [overflow-wrap:anywhere] whitespace-pre-line text-[#17334B] first:border-t-0"
                            >
                                <span className="block font-semibold">
                                    {change.label}
                                </span>
                                {change.from !== null && (
                                    <span className="block text-[#5D7180]">
                                        Before: {change.from}
                                    </span>
                                )}
                                <span className="block">
                                    {change.from !== null && 'After: '}
                                    {change.to ?? 'Empty'}
                                </span>
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </EntitySheet>
    );
}

const columns: Column<SystemAuditLogRow>[] = [
    {
        key: 'when',
        header: 'When',
        width: '14%',
        cell: (entry) => {
            const created = new Date(entry.created_at);

            return (
                <span className="flex flex-col leading-snug whitespace-nowrap">
                    {entryDate.format(created)}
                    <span className="text-sm text-[var(--slate)]">
                        {entryTime.format(created)}
                    </span>
                </span>
            );
        },
    },
    {
        key: 'who',
        header: 'Who',
        width: '19%',
        cell: (entry) => (
            <span className="flex min-w-0 flex-col leading-snug">
                <span className="truncate font-bold text-[var(--navy)]">
                    {entry.actor.name}
                </span>
                <span className="text-sm text-[var(--slate)]">
                    {entry.actor.role}
                </span>
            </span>
        ),
    },
    {
        key: 'action',
        header: 'Action',
        width: '22%',
        cell: (entry) => (
            <StatusPill
                tone={GROUP_TONE[entry.action_group]}
                className="text-sm whitespace-normal"
            >
                {entry.action}
            </StatusPill>
        ),
    },
    {
        key: 'record',
        header: 'Record',
        width: '21%',
        cell: ({ subject }) =>
            subject && (
                <span className="flex min-w-0 flex-col leading-snug">
                    <span className="truncate" title={subjectName(subject)}>
                        {subjectName(subject)}
                    </span>
                    <span className="text-sm text-[var(--slate)]">
                        {subject.type}
                    </span>
                </span>
            ),
    },
    {
        key: 'changes',
        header: 'Changes',
        cell: ({ changes }) =>
            changes.length > 0 && (
                <span className="line-clamp-2 max-w-[24rem] [overflow-wrap:anywhere] whitespace-normal">
                    {changes
                        .map(
                            (change) =>
                                `${change.label}: ${changeText(change)}`,
                        )
                        .join(' · ')}
                </span>
            ),
    },
];

export default function SystemAuditLog({
    entries,
    filters,
}: {
    entries: Paginated<SystemAuditLogRow>;
    filters: Filters;
}) {
    const [viewing, setViewing] = useState<SystemAuditLogRow | null>(null);

    const table = useServerTable<Filters>({
        url: system.auditLog().url,
        filters,
        page: entries.meta?.current_page ?? 1,
        defaults: DEFAULT_FILTERS,
        only: TABLE_PROPS,
    });
    const { q, subject, action, from, to } = table.values;

    const usedFilters = useMemo(
        () =>
            Object.fromEntries(
                Object.entries(filters).filter(
                    ([, value]) => value !== null && value !== 'all',
                ),
            ),
        [filters],
    );
    const isFiltered = Object.keys(usedFilters).length > 0;

    return (
        <>
            <Head title="Audit log" />

            <DashboardPage>
                <PageHeader
                    title="Audit log"
                    subtitle="Who changed what, and when. Times are in Manila time."
                    data-testid="header-audit-log"
                    actions={
                        <Button asChild variant="secondary" size="md">
                            {/* A plain link: Inertia can't receive a file. */}
                            <a
                                href={
                                    exportAuditLog({ query: usedFilters }).url
                                }
                                data-testid="button-export-audit"
                            >
                                <Download
                                    className="size-4"
                                    aria-hidden="true"
                                />
                                Export to CSV
                            </a>
                        </Button>
                    }
                />

                <DataTable<SystemAuditLogRow>
                    columns={columns}
                    data={entries.data}
                    loading={table.loading}
                    getRowId={(entry) => String(entry.id)}
                    getRowTestId={(entry) => `row-audit-${entry.id}`}
                    renderRowActions={(entry) => (
                        <button
                            type="button"
                            onClick={() => setViewing(entry)}
                            aria-label={`View details: ${entry.actor.name}, ${entry.action}`}
                            title="View details"
                            className={rowIconButtonClasses}
                            data-testid={`button-view-audit-${entry.id}`}
                        >
                            <Eye
                                className="size-5"
                                strokeWidth={2}
                                aria-hidden="true"
                            />
                        </button>
                    )}
                    toolbar={
                        <DataTableToolbar data-testid="toolbar-audit">
                            <DataTableField
                                label="Search"
                                htmlFor="filter-audit-search"
                                className="flex-[2_1_300px]"
                            >
                                <DataTableSearch
                                    id="filter-audit-search"
                                    value={q ?? ''}
                                    onChange={(value) =>
                                        table.setFilter('q', value || null)
                                    }
                                    placeholder="Search person, agency or job"
                                    className="w-full"
                                    data-testid="input-search-audit"
                                />
                            </DataTableField>
                            <DataTableField
                                label="Action"
                                htmlFor="filter-audit-action"
                            >
                                <DataTableSelect<Filters['action']>
                                    id="filter-audit-action"
                                    value={action}
                                    onValueChange={(value) =>
                                        table.setFilter('action', value)
                                    }
                                    options={ACTION_OPTIONS}
                                    ariaLabel="Filter by action"
                                    data-testid="select-audit-action"
                                />
                            </DataTableField>
                            <DataTableField
                                label="Record type"
                                htmlFor="filter-audit-subject"
                            >
                                <DataTableSelect<Filters['subject']>
                                    id="filter-audit-subject"
                                    value={subject}
                                    onValueChange={(value) =>
                                        table.setFilter('subject', value)
                                    }
                                    options={SUBJECT_OPTIONS}
                                    ariaLabel="Filter by record type"
                                    data-testid="select-audit-subject"
                                />
                            </DataTableField>
                            {(
                                [
                                    ['from', 'From date', from],
                                    ['to', 'To date', to],
                                ] as const
                            ).map(([key, label, value]) => (
                                <DataTableField
                                    key={key}
                                    label={label}
                                    htmlFor={`filter-audit-${key}`}
                                >
                                    <Input
                                        id={`filter-audit-${key}`}
                                        type="date"
                                        value={value ?? ''}
                                        min={
                                            key === 'to'
                                                ? (from ?? undefined)
                                                : undefined
                                        }
                                        max={
                                            key === 'from'
                                                ? (to ?? undefined)
                                                : undefined
                                        }
                                        onChange={(event) =>
                                            table.setFilter(
                                                key,
                                                event.target.value || null,
                                            )
                                        }
                                        className="h-11 rounded-md border-[#DBE3E5] bg-white text-[15px] text-[#17334B] shadow-none"
                                        data-testid={`input-audit-${key}`}
                                    />
                                </DataTableField>
                            ))}
                            <DataTableRefreshButton
                                onClick={table.reset}
                                data-testid="button-refresh-audit"
                            />
                        </DataTableToolbar>
                    }
                    pagination={{
                        page: table.page,
                        totalPages: entries.meta?.last_page ?? 1,
                        onPageChange: (next) => table.setPage(next),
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
                                    : 'No entries yet'
                            }
                            message={
                                isFiltered
                                    ? 'Try a different search, action or date.'
                                    : 'Changes made on the site will appear here.'
                            }
                            onReset={isFiltered ? table.reset : undefined}
                        />
                    }
                    data-testid="table-audit"
                />
            </DashboardPage>

            {viewing && (
                <AuditDetailSheet
                    entry={viewing}
                    onClose={() => setViewing(null)}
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
