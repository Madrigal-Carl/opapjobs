import { Head, router, useForm } from '@inertiajs/react';
import {
    Check,
    CircleCheck,
    Clock,
    Eye,
    Inbox,
    MessageSquare,
    RotateCcw,
    SearchX,
    ShieldAlert,
} from 'lucide-react';
import type { FormEvent } from 'react';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { show as showJobPost } from '@/routes/dashboard/system/job-posts';
import type { StatusPillTone } from '@/components/dashboard/badges';
import { StatusPill } from '@/components/dashboard/badges';
import type {
    Column,
    DataTableAccent,
} from '@/components/dashboard/data-table';
import {
    DataTable,
    DataTableField,
    DataTableRefreshButton,
    DataTableSearch,
    DataTableSelect,
    DataTableToolbar,
} from '@/components/dashboard/data-table';
import { DashboardEmptyState } from '@/components/dashboard/empty-state';
import { DashboardPage } from '@/components/dashboard/page';
import { PageHeader } from '@/components/dashboard/page-header';
import { rowIconButtonClasses } from '@/components/dashboard/row-icon-button';
import {
    ModalAction,
    ModalCancel,
    ModalCaption,
    ModalDetails,
    ModalField,
    ModalPerson,
    modalTextareaClasses,
} from '@/components/modal';
import { EntitySheet } from '@/components/system/entity-sheet';
import { KpiCard, KpiGrid } from '@/components/system/system-kpi-card';
import { Textarea } from '@/components/ui/textarea';
import { useServerTable } from '@/hooks/use-server-table';
import * as system from '@/routes/dashboard/system';
import {
    reply as replyToMessage,
    status as messageStatus,
} from '@/routes/dashboard/system/contact-messages';
import type { Paginated } from '@/types/pagination';
import type {
    SystemContactMessageFilters,
    SystemContactMessageKpis,
    SystemContactMessageRow,
} from '@/types/system-contact-message';

/**
 * Contact Us: every message sent from the public Contact us page. Opening a
 * new message marks it Open; the superadmin replies here, then marks it
 * resolved.
 */

type Filters = SystemContactMessageFilters;

type Status = SystemContactMessageRow['status'];

const DEFAULT_FILTERS: Filters = { q: null, status: 'all', sort: 'newest' };
const TABLE_PROPS = ['messages', 'filters'];

const STATUS_LABELS: Record<Status, string> = {
    new: 'New',
    open: 'Open',
    resolved: 'Resolved',
};

const STATUS_TONE: Record<Status, StatusPillTone> = {
    new: 'warning',
    open: 'blue',
    resolved: 'teal',
};

const ACCENT: Record<Status, DataTableAccent> = {
    new: 'amber',
    open: 'blue',
    resolved: 'teal',
};

const STATUS_OPTIONS: { value: Filters['status']; label: string }[] = [
    { value: 'all', label: 'All statuses' },
    { value: 'new', label: 'New' },
    { value: 'open', label: 'Open' },
    { value: 'resolved', label: 'Resolved' },
];

const SORT_OPTIONS: { value: Filters['sort']; label: string }[] = [
    { value: 'newest', label: 'Newest first' },
    { value: 'oldest', label: 'Oldest first' },
];

const receivedDate = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
});
const receivedTime = new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
});

function senderName(message: SystemContactMessageRow): string {
    return message.name ?? 'No name given';
}

function SenderTag({ message }: { message: SystemContactMessageRow }) {
    return (
        <span className="rounded bg-[#EEF2F4] px-1.5 text-[11px] font-semibold whitespace-nowrap text-[#3E5466]">
            {message.is_applicant ? 'Applicant' : 'Guest'}
        </span>
    );
}

function MessageStatusPill({
    message,
    className,
}: {
    message: SystemContactMessageRow;
    className?: string;
}) {
    return (
        <StatusPill
            tone={STATUS_TONE[message.status]}
            className={className}
            data-testid={`status-message-${message.id}`}
        >
            {STATUS_LABELS[message.status]}
        </StatusPill>
    );
}

/** The details modal for one message, as drawn on the canvas (Contact Us · Details). */
function MessageDetailSheet({
    message,
    busy,
    onClose,
    onChangeStatus,
}: {
    message: SystemContactMessageRow;
    busy: boolean;
    onClose: () => void;
    onChangeStatus: (action: 'resolve' | 'reopen') => void;
}) {
    const created = new Date(message.created_at);
    const resolved = message.status === 'resolved';
    const form = useForm({ body: '' });

    function sendReply(event: FormEvent) {
        event.preventDefault();
        form.post(replyToMessage({ message: message.id }).url, {
            preserveScroll: true,
            preserveState: true,
            onSuccess: () => form.reset(),
        });
    }

    return (
        <EntitySheet
            open
            onOpenChange={(open) => {
                if (!open) {
                    onClose();
                }
            }}
            tone="navy"
            icon={Inbox}
            title="Contact message details"
            description="Sent from the Contact us page."
            footerSpread
            data-testid="sheet-message-details"
            footer={
                <>
                    <ModalCancel
                        onClick={() =>
                            onChangeStatus(resolved ? 'reopen' : 'resolve')
                        }
                        disabled={busy}
                        data-testid={
                            resolved
                                ? 'button-reopen-message'
                                : 'button-resolve-message'
                        }
                    >
                        {resolved ? (
                            <RotateCcw aria-hidden="true" />
                        ) : (
                            <Check aria-hidden="true" />
                        )}
                        {resolved ? 'Reopen' : 'Mark resolved'}
                    </ModalCancel>
                    {message.can_reply && (
                        <ModalAction
                            type="submit"
                            form="form-reply"
                            busy={form.processing}
                            disabled={busy}
                            data-testid="button-send-reply"
                        >
                            Send reply
                        </ModalAction>
                    )}
                </>
            }
        >
            <ModalPerson
                name={senderName(message)}
                subtitle={
                    message.is_applicant ? 'Applicant' : 'Guest · no account'
                }
            />

            <ModalDetails
                labelWidth={130}
                rows={[
                    {
                        label: 'Status',
                        value: (
                            <MessageStatusPill
                                message={message}
                                className="h-7 rounded-full px-2.5 text-[13px]"
                            />
                        ),
                    },
                    {
                        label: 'Email',
                        value: (
                            <a
                                href={`mailto:${message.email}`}
                                className="text-[var(--teal-ink)] underline-offset-2 hover:underline"
                            >
                                {message.email}
                            </a>
                        ),
                    },
                    {
                        label: 'Received',
                        value: `${receivedDate.format(created)} · ${receivedTime.format(created)}`,
                    },
                ]}
            />

            {message.is_listing_report && (
                <p
                    className="m-0 flex items-start gap-3 rounded-xl border border-[#F4C7C3] bg-[#FEF3F2] px-4 py-3 text-[15px] leading-normal text-[#7A271A]"
                    data-testid="note-listing-report"
                >
                    <ShieldAlert
                        className="mt-0.5 size-5 shrink-0"
                        aria-hidden="true"
                    />
                    {message.job ? (
                        <span>
                            Report about{' '}
                            <a
                                href={showJobPost(message.job.id).url}
                                className="font-bold underline"
                                data-testid="link-reported-job"
                            >
                                {message.job.title}
                            </a>
                            . Check it before you reply.
                        </span>
                    ) : (
                        'Listing report. Check the job post and agency before you reply.'
                    )}
                </p>
            )}

            <div>
                <ModalCaption>Message</ModalCaption>
                <p className="m-0 rounded-xl border border-[#E6ECEE] px-4 py-3 text-[15px] leading-normal break-words whitespace-pre-line text-[#17334B]">
                    {message.message}
                </p>
            </div>

            {message.replies.length > 0 && (
                <div data-testid="message-replies">
                    <ModalCaption>Replies</ModalCaption>
                    <ul className="m-0 flex list-none flex-col gap-3 p-0">
                        {message.replies.map((sent) => (
                            <li
                                key={sent.id}
                                className="rounded-xl border border-[#CFE6E3] bg-[#EEF8F7] px-4 py-3 text-[15px] leading-normal text-[#17334B]"
                            >
                                <p className="m-0 break-words whitespace-pre-line">
                                    {sent.body}
                                </p>
                                <p className="m-0 mt-2 text-sm text-[#5D7180]">
                                    {sent.author ?? 'OPAP'} ·{' '}
                                    {receivedDate.format(
                                        new Date(sent.created_at),
                                    )}{' '}
                                    ·{' '}
                                    {receivedTime.format(
                                        new Date(sent.created_at),
                                    )}
                                </p>
                            </li>
                        ))}
                    </ul>
                </div>
            )}

            {message.can_reply ? (
                <form id="form-reply" onSubmit={sendReply} noValidate>
                    <ModalField
                        label="Your reply"
                        htmlFor="reply-body"
                        hint="We email it and keep a copy here."
                        error={form.errors.body}
                    >
                        <Textarea
                            id="reply-body"
                            maxLength={5000}
                            value={form.data.body}
                            onChange={(event) =>
                                form.setData('body', event.target.value)
                            }
                            aria-invalid={Boolean(form.errors.body)}
                            className={modalTextareaClasses}
                            data-testid="input-reply"
                        />
                    </ModalField>
                </form>
            ) : (
                <p className="m-0 text-[15px] text-[#5D7180]">
                    This person deleted their account, so you can’t reply.
                </p>
            )}
        </EntitySheet>
    );
}

export default function SystemContactMessages({
    messages,
    filters,
    kpis,
}: {
    messages: Paginated<SystemContactMessageRow>;
    filters: Partial<SystemContactMessageFilters>;
    kpis?: SystemContactMessageKpis;
}) {
    const [viewingId, setViewingId] = useState<number | null>(null);
    const [snapshot, setSnapshot] = useState<SystemContactMessageRow | null>(
        null,
    );
    const [saving, setSaving] = useState(false);

    // Stable identity: the table re-syncs whenever this object changes.
    const serverFilters = useMemo<Filters>(
        () => ({
            q: filters.q ?? null,
            status: filters.status ?? 'all',
            sort: filters.sort ?? 'newest',
        }),
        [filters],
    );

    const table = useServerTable<Filters>({
        url: system.contactMessages().url,
        filters: serverFilters,
        page: messages.meta?.current_page ?? 1,
        defaults: DEFAULT_FILTERS,
        only: TABLE_PROPS,
    });

    const { q, status, sort } = table.values;
    const isFiltered = (q ?? '').trim() !== '' || status !== 'all';

    // The open modal follows the freshest row, so a status change shows at once.
    const viewing =
        viewingId === null
            ? null
            : (messages.data.find((message) => message.id === viewingId) ??
              snapshot);

    function changeStatus(
        message: SystemContactMessageRow,
        action: 'open' | 'resolve' | 'reopen',
    ) {
        router.post(
            messageStatus({ message: message.id }).url,
            { action },
            {
                preserveScroll: true,
                preserveState: true,
                onStart: () => setSaving(true),
                onFinish: () => setSaving(false),
                onError: (errors) =>
                    toast.error(
                        errors.action ?? 'The message could not be changed.',
                    ),
            },
        );
    }

    function view(message: SystemContactMessageRow) {
        setSnapshot(message);
        setViewingId(message.id);

        if (message.status === 'new') {
            changeStatus(message, 'open');
        }
    }

    const columns: Column<SystemContactMessageRow>[] = [
        {
            key: 'from',
            header: 'From',
            width: '28%',
            cell: (message) => (
                <span className="flex min-w-0 items-center gap-2">
                    <span className="truncate font-bold text-[var(--navy)]">
                        {senderName(message)}
                    </span>
                    <SenderTag message={message} />
                </span>
            ),
        },
        {
            key: 'email',
            header: 'Email',
            width: '34%',
            cell: (message) => (
                <span className="block truncate text-[var(--ink)]">
                    {message.email}
                </span>
            ),
        },
        {
            key: 'received',
            header: 'Received',
            width: '17%',
            cell: (message) => {
                const created = new Date(message.created_at);

                return (
                    <span className="flex flex-col leading-snug">
                        <span className="whitespace-nowrap">
                            {receivedDate.format(created)}
                        </span>
                        <span className="text-xs text-[var(--slate)]">
                            {receivedTime.format(created)}
                        </span>
                    </span>
                );
            },
        },
        {
            key: 'status',
            header: 'Status',
            width: '15%',
            cell: (message) => <MessageStatusPill message={message} />,
        },
    ];

    return (
        <>
            <Head title="Contact Us" />

            <DashboardPage>
                <PageHeader
                    title="Contact Us"
                    subtitle="Sent from the Contact us page. Reply here, then mark resolved."
                    data-testid="header-contact-messages"
                />

                <KpiGrid>
                    <KpiCard
                        label="New"
                        value={kpis?.new ?? 0}
                        loading={!kpis}
                        caption="Not opened yet"
                        icon={MessageSquare}
                        tone="amber"
                        data-testid="kpi-messages-new"
                    />
                    <KpiCard
                        label="Listing reports"
                        value={kpis?.listing_reports ?? 0}
                        loading={!kpis}
                        caption="Not resolved — check first"
                        icon={ShieldAlert}
                        tone="red"
                        data-testid="kpi-messages-listing-reports"
                    />
                    <KpiCard
                        label="Open"
                        value={kpis?.open ?? 0}
                        loading={!kpis}
                        caption="Opened, not resolved"
                        icon={Clock}
                        tone="blue"
                        data-testid="kpi-messages-open"
                    />
                    <KpiCard
                        label="Resolved"
                        value={kpis?.resolved ?? 0}
                        loading={!kpis}
                        caption="Last 30 days"
                        icon={CircleCheck}
                        tone="green"
                        data-testid="kpi-messages-resolved"
                    />
                </KpiGrid>

                <DataTable<SystemContactMessageRow>
                    columns={columns}
                    data={messages.data}
                    loading={table.loading}
                    getRowId={(message) => String(message.id)}
                    getRowTestId={(message) => `row-message-${message.id}`}
                    getRowAccent={(message) => ACCENT[message.status]}
                    renderRowActions={(message) => (
                        <button
                            type="button"
                            onClick={() => view(message)}
                            aria-label={`View message from ${senderName(message)}`}
                            title="View message"
                            className={rowIconButtonClasses}
                            data-testid={`button-view-message-${message.id}`}
                        >
                            <Eye
                                className="size-5"
                                strokeWidth={2}
                                aria-hidden="true"
                            />
                        </button>
                    )}
                    toolbar={
                        <DataTableToolbar data-testid="messages-table-toolbar">
                            <DataTableField
                                label="Search"
                                htmlFor="filter-message-search"
                                className="flex-[2_1_300px]"
                            >
                                <DataTableSearch
                                    id="filter-message-search"
                                    value={q ?? ''}
                                    onChange={(value) =>
                                        table.setFilter('q', value || null)
                                    }
                                    placeholder="Search name, email or message"
                                    className="w-full"
                                    data-testid="input-search-messages"
                                />
                            </DataTableField>
                            <DataTableField
                                label="Status"
                                htmlFor="filter-message-status"
                            >
                                <DataTableSelect<Filters['status']>
                                    id="filter-message-status"
                                    value={status}
                                    onValueChange={(value) =>
                                        table.setFilter('status', value)
                                    }
                                    options={STATUS_OPTIONS}
                                    ariaLabel="Filter by status"
                                    data-testid="select-message-status"
                                />
                            </DataTableField>
                            <DataTableField
                                label="Sort by"
                                htmlFor="filter-message-sort"
                            >
                                <DataTableSelect<Filters['sort']>
                                    id="filter-message-sort"
                                    value={sort}
                                    onValueChange={(value) =>
                                        table.setFilter('sort', value)
                                    }
                                    options={SORT_OPTIONS}
                                    ariaLabel="Sort messages"
                                    data-testid="select-message-sort"
                                />
                            </DataTableField>
                            <DataTableRefreshButton
                                onClick={table.reset}
                                data-testid="button-refresh-messages"
                            />
                        </DataTableToolbar>
                    }
                    pagination={{
                        page: table.page,
                        totalPages: messages.meta?.last_page ?? 1,
                        onPageChange: (next) => table.setPage(next),
                        alwaysShow: true,
                        label: 'Contact messages pagination',
                        testIdPrefix: 'messages-pagination',
                    }}
                    emptyState={
                        <DashboardEmptyState
                            icon={isFiltered ? SearchX : Inbox}
                            title={
                                isFiltered
                                    ? 'No messages match your filters'
                                    : 'No messages yet'
                            }
                            message={
                                isFiltered
                                    ? 'Try a different search or status.'
                                    : 'Messages from the Contact us page will appear here.'
                            }
                            onReset={isFiltered ? table.reset : undefined}
                        />
                    }
                    data-testid="table-contact-messages"
                />
            </DashboardPage>

            {viewing && (
                <MessageDetailSheet
                    message={viewing}
                    busy={saving}
                    onClose={() => setViewingId(null)}
                    onChangeStatus={(action) => changeStatus(viewing, action)}
                />
            )}
        </>
    );
}

SystemContactMessages.layout = {
    breadcrumbs: [
        {
            title: 'Contact Us',
            href: system.contactMessages(),
        },
    ],
};
