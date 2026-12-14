import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    Archive,
    ArchiveRestore,
    Clock,
    Eye,
    EyeOff,
    MessageSquareText,
    Pencil,
    SearchX,
    Sparkles,
    Star,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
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
import {
    ModalAction,
    ModalCancel,
    ModalCaption,
    ModalConsequences,
    ModalDetails,
    ModalField,
    ModalPerson,
    ModalPill,
    modalTextareaClasses,
} from '@/components/modal';
import { StarRating } from '@/components/site/star-rating';
import { ConfirmDialog } from '@/components/system/confirm-dialog';
import {
    EntitySheet,
    SheetDetailActions,
} from '@/components/system/entity-sheet';
import { KpiCard, KpiGrid } from '@/components/system/system-kpi-card';
import type { SystemRowAction } from '@/components/system/system-row-menu';
import { SystemRowMenu } from '@/components/system/system-row-menu';
import { Checkbox } from '@/components/ui/checkbox';
import { Textarea } from '@/components/ui/textarea';
import { useServerTable } from '@/hooks/use-server-table';
import { cn } from '@/lib/utils';
import * as system from '@/routes/dashboard/system';
import { show as agencyShow } from '@/routes/dashboard/system/agencies';
import { show as applicantShow } from '@/routes/dashboard/system/applicants';
import {
    status as reviewStatus,
    update as reviewUpdate,
} from '@/routes/dashboard/system/reviews';
import type { Paginated } from '@/types/pagination';
import type {
    SystemReviewFilters,
    SystemReviewKpis,
    SystemReviewRow,
} from '@/types/system-review';

/**
 * Reviews (§7.4): every applicant review of an Agency, with its moderation
 * state. Rows, filters and counts come from the server; hiding takes a
 * review off the agency page and out of its rating without deleting it.
 */

const MAX_REVIEW_CHARS = 1000;

type Filters = SystemReviewFilters;

const DEFAULT_FILTERS: Filters = {
    q: null,
    agency: null,
    rating: null,
    status: 'all',
    sort: 'newest',
};
const TABLE_PROPS = ['reviews', 'filters'];

type Status = SystemReviewRow['status'];

const STATUS_LABELS: Record<Status, string> = {
    live: 'Live',
    hidden: 'Hidden',
    archived: 'Archived',
};

const STATUS_TONE: Record<Status, StatusPillTone> = {
    live: 'success',
    hidden: 'warning',
    archived: 'neutral',
};

const ACCENT: Record<Status, DataTableAccent> = {
    live: 'teal',
    hidden: 'amber',
    archived: 'neutral',
};

const STATUS_OPTIONS: { value: Filters['status']; label: string }[] = [
    { value: 'all', label: 'All reviews' },
    { value: 'live', label: 'Live' },
    { value: 'hidden', label: 'Hidden' },
    { value: 'edited', label: 'Edited by a moderator' },
    { value: 'archived', label: 'Archived' },
];

const SORT_OPTIONS: { value: Filters['sort']; label: string }[] = [
    { value: 'newest', label: 'Newest first' },
    { value: 'oldest', label: 'Oldest first' },
    { value: 'highest', label: 'Highest rating' },
    { value: 'lowest', label: 'Lowest rating' },
];

const RATING_OPTIONS = [
    { value: 'all', label: 'All ratings' },
    ...[5, 4, 3, 2, 1].map((value) => ({
        value: String(value),
        label: `${value} star${value === 1 ? '' : 's'}`,
    })),
];

const RATING_WORDS = ['Poor', 'Fair', 'Good', 'Very good', 'Excellent'];

const reviewDate = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
});

function formatDate(iso: string | null): string {
    return iso === null ? '—' : reviewDate.format(new Date(iso));
}

function reviewerName(review: SystemReviewRow): string {
    return review.reviewer?.name ?? 'Unknown applicant';
}

function agencyName(review: SystemReviewRow): string {
    return review.agency?.name ?? 'the agency';
}

function stars(count: number): string {
    return `${count} live ${count === 1 ? 'review' : 'reviews'}`;
}

/** "would go from 12 to 11 live reviews, averaging 4.3 out of 5." */
function liveChange(review: SystemReviewRow, delta: 1 | -1): string {
    const { count, rating_sum: sum } = review.agency_live;
    const next = count + delta;
    const nextSum = sum + delta * review.rating;

    if (next <= 0) {
        return `${agencyName(review)} would have no live reviews, so it shows no rating.`;
    }

    return `${agencyName(review)} would go from ${count} to ${stars(next)}, averaging ${(nextSum / next).toFixed(1)} out of 5.`;
}

type PendingKind = 'hide' | 'unhide' | 'archive' | 'restore';

type Pending = { kind: PendingKind; review: SystemReviewRow };

function dialogCopy({ kind, review }: Pending) {
    const name = reviewerName(review);
    const agency = agencyName(review);
    const lead = `${name}’s ${review.rating}-star review of ${agency}`;

    switch (kind) {
        case 'hide':
            return {
                title: 'Hide this review?',
                description: `${lead} comes off the agency page, but isn’t deleted.`,
                consequences: [
                    `It stops showing on ${agency}’s public page and in its rating.`,
                    liveChange(review, -1),
                    'It stays in this list marked Hidden, and you can unhide it at any time.',
                    'The applicant still sees it as their review and can’t post a second one.',
                ],
                confirmLabel: 'Hide review',
                tone: 'amber' as const,
                icon: EyeOff,
                destructive: false,
            };
        case 'unhide':
            return {
                title: 'Unhide this review?',
                description: `${lead} goes back on the agency page.`,
                consequences: [
                    `It shows on ${agency}’s public page again and counts in its rating.`,
                    liveChange(review, 1),
                    `Hidden on ${formatDate(review.hidden_at)} by ${review.hidden_by?.name ?? 'a moderator'}${review.hidden_reason ? `: “${review.hidden_reason}”` : '.'}`,
                ],
                confirmLabel: 'Unhide review',
                tone: 'teal' as const,
                icon: Eye,
                destructive: false,
            };
        case 'archive':
            return {
                title: 'Archive this review?',
                description: `${lead} leaves every list straight away.`,
                consequences: [
                    review.status === 'hidden'
                        ? `It is hidden, so ${agency}’s rating doesn’t change.`
                        : liveChange(review, -1),
                    'You can restore it from the Archived filter.',
                ],
                confirmLabel: 'Archive',
                tone: undefined,
                icon: undefined,
                destructive: true,
            };
        default:
            return {
                title: 'Restore this review?',
                description: `${lead} returns to the list.`,
                consequences: [
                    review.hidden_at !== null
                        ? 'It stays hidden from the agency page until you unhide it.'
                        : liveChange(review, 1),
                ],
                confirmLabel: 'Restore',
                tone: undefined,
                icon: undefined,
                destructive: false,
            };
    }
}

/** The read-only details modal for one review. */
function ReviewDetailSheet({
    review,
    onClose,
    onEdit,
    onArchive,
}: {
    review: SystemReviewRow;
    onClose: () => void;
    onEdit: () => void;
    onArchive: () => void;
}) {
    const archived = review.status === 'archived';

    return (
        <EntitySheet
            open
            onOpenChange={(open) => {
                if (!open) {
                    onClose();
                }
            }}
            tone="navy"
            icon={Star}
            title="Review details"
            description="What the applicant wrote and how it affects the rating."
            footerSpread
            data-testid="sheet-review-details"
            footer={
                <SheetDetailActions
                    onClose={onClose}
                    onArchive={archived ? undefined : onArchive}
                    onEdit={archived ? undefined : onEdit}
                    editLabel="Edit review"
                />
            }
        >
            <ModalPerson
                name={reviewerName(review)}
                subtitle={`Reviewed ${agencyName(review)}`}
                aside={<StarRating rating={review.rating} size={18} />}
            />

            <ModalDetails
                rows={[
                    { label: 'Rating', value: `${review.rating} out of 5` },
                    {
                        label: 'Submitted',
                        value: formatDate(review.created_at),
                    },
                    {
                        label: 'Status',
                        value: (
                            <StatusPill
                                tone={STATUS_TONE[review.status]}
                                className="h-7 rounded-full px-2.5 text-[13px]"
                            >
                                {STATUS_LABELS[review.status]}
                            </StatusPill>
                        ),
                    },
                    {
                        label: 'Moderator edit',
                        value:
                            review.edited_at === null
                                ? 'None'
                                : `${formatDate(review.edited_at)}${review.edited_by ? ` by ${review.edited_by.name}` : ''}`,
                    },
                    ...(review.hidden_at === null
                        ? []
                        : [
                              {
                                  label: 'Hidden',
                                  value: `${formatDate(review.hidden_at)}${review.hidden_by ? ` by ${review.hidden_by.name}` : ''}${review.hidden_reason ? `: “${review.hidden_reason}”` : ''}`,
                              },
                          ]),
                ]}
            />

            <div>
                <ModalCaption>Review text</ModalCaption>
                <p className="m-0 rounded-xl border border-[#E6ECEE] px-4 py-3 text-[15px] leading-normal break-words whitespace-pre-line text-[#17334B]">
                    {review.review_text ??
                        'No text — this review carries its rating alone.'}
                </p>
            </div>
        </EntitySheet>
    );
}

/** Five large star radios, with the chosen rating spelled out beside them. */
function StarPicker({
    value,
    original,
    onChange,
}: {
    value: number;
    original: number;
    onChange: (rating: number) => void;
}) {
    return (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <div
                role="radiogroup"
                aria-labelledby="edit-review-rating-label"
                className="flex gap-1"
            >
                {[1, 2, 3, 4, 5].map((n) => (
                    <button
                        key={n}
                        type="button"
                        role="radio"
                        aria-checked={n === value}
                        aria-label={`${n} ${n === 1 ? 'star' : 'stars'}, ${RATING_WORDS[n - 1]}`}
                        onClick={() => onChange(n)}
                        className="flex size-12 items-center justify-center rounded-[10px] transition-colors hover:bg-[#FDF5E3] focus-visible:ring-2 focus-visible:ring-[var(--teal)]/40 focus-visible:outline-none"
                        data-testid={`edit-review-star-${n}`}
                    >
                        <svg
                            width="34"
                            height="34"
                            viewBox="0 0 24 24"
                            aria-hidden="true"
                        >
                            <path
                                d="M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.4l-5.8 3.1 1.1-6.5-4.7-4.6 6.5-.9z"
                                fill={n <= value ? '#F3B344' : '#FFFFFF'}
                                stroke={n <= value ? '#D9952A' : '#C9D3D8'}
                                strokeWidth="1.4"
                                strokeLinejoin="round"
                            />
                        </svg>
                    </button>
                ))}
            </div>
            <span className="flex flex-col leading-[1.3]">
                <b className="text-base text-[#102A43]">
                    {value} out of 5 · {RATING_WORDS[value - 1]}
                </b>
                <span
                    className={cn(
                        'text-[13px]',
                        value === original
                            ? 'text-[#5D7180]'
                            : 'text-[#8A5308]',
                    )}
                >
                    {value === original
                        ? 'Same as the reviewer gave'
                        : `Changed from ${original} stars`}
                </span>
            </span>
        </div>
    );
}

/** The moderator's edit modal, as drawn on the canvas (Reviews · Edit). */
function ReviewEditDialog({
    review,
    actorName,
    onClose,
}: {
    review: SystemReviewRow;
    actorName: string;
    onClose: () => void;
}) {
    const [rating, setRating] = useState(review.rating);
    const [text, setText] = useState(review.review_text ?? '');
    const [reason, setReason] = useState('');
    const [notify, setNotify] = useState(true);
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [saving, setSaving] = useState(false);
    const firstName = reviewerName(review).split(' ')[0];

    function save() {
        router.put(
            reviewUpdate({ review: review.id }).url,
            { rating, review_text: text, reason, notify },
            {
                preserveScroll: true,
                onStart: () => setSaving(true),
                onFinish: () => setSaving(false),
                onSuccess: onClose,
                onError: setErrors,
            },
        );
    }

    return (
        <EntitySheet
            open
            onOpenChange={(open) => {
                if (!open) {
                    onClose();
                }
            }}
            tone="teal"
            icon={Pencil}
            width={620}
            title="Edit review"
            description="Change the rating or wording. The original stays in the audit log."
            footerSpread
            data-testid="sheet-review-edit"
            footer={
                <>
                    <span className="hidden items-center gap-1.5 text-sm text-[#5D7180] sm:inline-flex">
                        <Clock className="size-4" aria-hidden="true" />
                        Logged as {actorName}
                    </span>
                    <span className="flex gap-3">
                        <ModalCancel onClick={onClose}>Cancel</ModalCancel>
                        <ModalAction
                            onClick={save}
                            disabled={saving}
                            data-testid="sheet-save-review"
                        >
                            Save changes
                        </ModalAction>
                    </span>
                </>
            }
        >
            <ModalPerson
                name={reviewerName(review)}
                subtitle={
                    <>
                        Review of{' '}
                        <b className="font-semibold text-[#17334B]">
                            {agencyName(review)}
                        </b>{' '}
                        · {formatDate(review.created_at)}
                    </>
                }
                aside={
                    review.status === 'hidden' ? (
                        <ModalPill tone="amber">Hidden</ModalPill>
                    ) : (
                        <span className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full bg-[#E2F3EA] px-2.5 text-[13px] font-semibold text-[#1F7A4D]">
                            <span
                                className="size-[7px] rounded-full bg-[#1F7A4D]"
                                aria-hidden="true"
                            />
                            Live
                        </span>
                    )
                }
            />

            <ModalField
                label="Rating"
                labelId="edit-review-rating-label"
                error={errors.rating}
            >
                <StarPicker
                    value={rating}
                    original={review.rating}
                    onChange={setRating}
                />
            </ModalField>

            <ModalField
                label="Review text"
                htmlFor="edit-review-text"
                error={errors.review_text}
                hint={
                    <span className="flex justify-between gap-3">
                        <span>
                            Remove personal details, contact numbers and links.
                            Keep the reviewer’s meaning.
                        </span>
                        <span className="shrink-0 tabular-nums">
                            {text.length} / {MAX_REVIEW_CHARS}
                        </span>
                    </span>
                }
            >
                <Textarea
                    id="edit-review-text"
                    value={text}
                    maxLength={MAX_REVIEW_CHARS}
                    onChange={(event) => setText(event.target.value)}
                    placeholder="What the applicant wrote."
                    className={cn(modalTextareaClasses, 'min-h-[132px]')}
                    data-testid="input-edit-review-text"
                />
            </ModalField>

            <ModalField
                label="Reason for the edit"
                htmlFor="edit-review-reason"
                error={errors.reason}
                hint="Saved with the edit in the audit log."
            >
                <Textarea
                    id="edit-review-reason"
                    required
                    value={reason}
                    maxLength={500}
                    onChange={(event) => setReason(event.target.value)}
                    placeholder="e.g. Removed the recruiter’s phone number from the review."
                    className={cn(modalTextareaClasses, 'min-h-[88px]')}
                    data-testid="input-edit-review-reason"
                />
            </ModalField>

            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[#E6ECEE] px-4 py-3.5">
                <Checkbox
                    checked={notify}
                    onCheckedChange={(next) => setNotify(next === true)}
                    className="mt-0.5 size-5 rounded-md border-2 border-[#C9D3D8] bg-white shadow-none data-[state=checked]:border-[#1F6F66] data-[state=checked]:bg-[#1F6F66]"
                    data-testid="checkbox-edit-review-notify"
                />
                <span className="leading-[1.45]">
                    <b className="font-semibold text-[#102A43]">
                        Let {firstName} know the review was edited
                    </b>
                    <br />
                    <span className="text-sm text-[#5D7180]">
                        Sends an email with the reason above.
                    </span>
                </span>
            </label>
        </EntitySheet>
    );
}

export default function SystemReviews({
    reviews,
    filters,
    agencies,
    kpis,
}: {
    reviews: Paginated<SystemReviewRow>;
    filters: Partial<SystemReviewFilters>;
    agencies: { id: number; name: string }[];
    kpis?: SystemReviewKpis;
}) {
    const actorName = usePage().props.auth.user.name;
    const [viewing, setViewing] = useState<SystemReviewRow | null>(null);
    const [editing, setEditing] = useState<SystemReviewRow | null>(null);
    const [pending, setPending] = useState<Pending | null>(null);
    const [reason, setReason] = useState('');
    const [reasonError, setReasonError] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);

    // Stable identity: the table re-syncs whenever this object changes.
    const serverFilters = useMemo<Filters>(
        () => ({
            q: filters.q ?? null,
            agency: filters.agency ?? null,
            rating: filters.rating ?? null,
            status: filters.status ?? 'all',
            sort: filters.sort ?? 'newest',
        }),
        [filters],
    );

    const table = useServerTable<Filters>({
        url: system.reviews().url,
        filters: serverFilters,
        page: reviews.meta?.current_page ?? 1,
        defaults: DEFAULT_FILTERS,
        only: TABLE_PROPS,
    });

    const { q, agency, rating, status, sort } = table.values;
    const isFiltered =
        (q ?? '').trim() !== '' ||
        agency !== null ||
        rating !== null ||
        status !== 'all';

    const agencyOptions = useMemo(
        () => [
            { value: 'all', label: 'All Agencies' },
            ...agencies.map((entry) => ({
                value: String(entry.id),
                label: entry.name,
            })),
        ],
        [agencies],
    );

    function openPending(kind: PendingKind, review: SystemReviewRow) {
        setReason('');
        setReasonError(null);
        setPending({ kind, review });
    }

    function confirmPending() {
        if (!pending) {
            return;
        }

        if (pending.kind === 'hide' && reason.trim() === '') {
            setReasonError('Say why the review is hidden.');
            return;
        }

        router.post(
            reviewStatus({ review: pending.review.id }).url,
            {
                action: pending.kind,
                reason: pending.kind === 'hide' ? reason : null,
            },
            {
                preserveScroll: true,
                onStart: () => setSaving(true),
                onFinish: () => setSaving(false),
                onSuccess: () => setPending(null),
                onError: (errors) => {
                    if (errors.reason) {
                        setReasonError(errors.reason);
                        return;
                    }

                    toast.error(
                        errors.action ?? 'The review could not be changed.',
                    );
                },
            },
        );
    }

    function rowMenu(review: SystemReviewRow) {
        const actions: SystemRowAction[] = [
            {
                label: 'View details',
                icon: Eye,
                testId: 'menu-view-review',
                onSelect: () => setViewing(review),
            },
        ];

        if (review.status === 'archived') {
            actions.push({
                label: 'Restore review',
                icon: ArchiveRestore,
                testId: 'menu-restore-review',
                onSelect: () => openPending('restore', review),
            });
        } else {
            actions.push(
                {
                    label: 'Edit review',
                    icon: Pencil,
                    testId: 'menu-edit-review',
                    onSelect: () => setEditing(review),
                },
                review.status === 'hidden'
                    ? {
                          label: 'Unhide review',
                          icon: Eye,
                          testId: 'menu-unhide-review',
                          onSelect: () => openPending('unhide', review),
                      }
                    : {
                          label: 'Hide review',
                          icon: EyeOff,
                          testId: 'menu-hide-review',
                          onSelect: () => openPending('hide', review),
                      },
                {
                    label: 'Archive review',
                    icon: Archive,
                    destructive: true,
                    hint: 'Archived reviews leave every list',
                    testId: 'menu-archive-review',
                    onSelect: () => openPending('archive', review),
                },
            );
        }

        return (
            <SystemRowMenu
                actions={actions}
                label={`Actions for the review by ${reviewerName(review)}`}
                testId={`row-menu-review-${review.id}`}
            />
        );
    }

    const columns: Column<SystemReviewRow>[] = [
        {
            key: 'reviewer',
            header: 'Reviewer',
            cell: (review) => (
                <div className="min-w-0">
                    {review.reviewer ? (
                        <Link
                            href={applicantShow({
                                applicant: review.reviewer.id,
                            })}
                            data-testid={`link-applicant-${review.id}`}
                            className="block truncate font-medium text-[var(--navy)] transition-colors hover:text-[var(--teal-ink)] focus-visible:ring-2 focus-visible:ring-[var(--teal)]/40 focus-visible:outline-none"
                        >
                            {review.reviewer.name}
                        </Link>
                    ) : (
                        <span className="block truncate font-medium text-[var(--navy)]">
                            Unknown applicant
                        </span>
                    )}
                    <span className="block truncate text-xs text-[var(--slate)]">
                        {review.reviewer?.email ?? 'No account on file'}
                    </span>
                </div>
            ),
        },
        {
            key: 'agency',
            header: 'Agency',
            width: '22%',
            cell: (review) => (
                <div className="min-w-0">
                    {review.agency ? (
                        <Link
                            href={agencyShow({ agency: review.agency.id })}
                            data-testid={`link-agency-${review.id}`}
                            className="block truncate font-medium text-[var(--navy)] transition-colors hover:text-[var(--teal-ink)] focus-visible:ring-2 focus-visible:ring-[var(--teal)]/40 focus-visible:outline-none"
                        >
                            {review.agency.name}
                        </Link>
                    ) : (
                        <span className="block truncate">Unknown agency</span>
                    )}
                    {review.agency?.city && (
                        <span className="block truncate text-xs text-[var(--slate)]">
                            {review.agency.city}
                        </span>
                    )}
                </div>
            ),
        },
        {
            key: 'rating',
            header: 'Rating',
            width: '150px',
            cell: (review) => (
                <span className="flex items-center gap-2 whitespace-nowrap">
                    <StarRating
                        rating={review.rating}
                        size={13}
                        testId={`stars-review-${review.id}`}
                    />
                    <span className="text-sm font-semibold text-[var(--navy)] tabular-nums">
                        {review.rating} / 5
                    </span>
                </span>
            ),
        },
        {
            key: 'review',
            header: 'Review',
            cell: (review) =>
                review.review_text === null ? (
                    <span className="text-xs text-[var(--slate)] italic">
                        Rating only — no text
                    </span>
                ) : (
                    <span
                        className="line-clamp-1 text-[15px] text-[#17334B]"
                        title={review.review_text}
                    >
                        {review.review_text}
                    </span>
                ),
        },
        {
            key: 'status',
            header: 'Status',
            width: '120px',
            cell: (review) => (
                <StatusPill
                    tone={STATUS_TONE[review.status]}
                    data-testid={`status-review-${review.id}`}
                >
                    {review.edited_at !== null && review.status === 'live'
                        ? 'Edited'
                        : STATUS_LABELS[review.status]}
                </StatusPill>
            ),
        },
    ];

    const copy = pending ? dialogCopy(pending) : null;

    return (
        <>
            <Head title="Reviews" />

            <DashboardPage>
                <PageHeader
                    title="Reviews"
                    subtitle="What Applicants say about each Agency, and the moderation state of every review."
                    data-testid="header-reviews"
                />

                <KpiGrid>
                    <KpiCard
                        label="Average rating"
                        value={
                            kpis?.average == null
                                ? '—'
                                : `${kpis.average.toFixed(1)} / 5`
                        }
                        loading={!kpis}
                        caption={
                            kpis && kpis.live === 0
                                ? 'No live reviews yet'
                                : `Across ${kpis?.live ?? 0} live reviews`
                        }
                        icon={Star}
                        tone="amber"
                        data-testid="kpi-reviews-average"
                    />
                    <KpiCard
                        label="Live reviews"
                        value={kpis?.live ?? 0}
                        loading={!kpis}
                        caption="Shown on agency pages"
                        icon={MessageSquareText}
                        tone="blue"
                        data-testid="kpi-reviews-total"
                    />
                    <KpiCard
                        label="5-star share"
                        value={`${kpis?.five_star_share ?? 0}%`}
                        loading={!kpis}
                        caption="Of live reviews"
                        icon={Sparkles}
                        tone="teal"
                        data-testid="kpi-reviews-five-star"
                    />
                    <KpiCard
                        label="Hidden"
                        value={kpis?.hidden ?? 0}
                        loading={!kpis}
                        caption="Off agency pages by a moderator"
                        icon={EyeOff}
                        tone="violet"
                        data-testid="kpi-reviews-hidden"
                    />
                </KpiGrid>

                <DataTable<SystemReviewRow>
                    columns={columns}
                    data={reviews.data}
                    loading={table.loading}
                    getRowId={(review) => String(review.id)}
                    getRowTestId={(review) => `row-review-${review.id}`}
                    getRowAccent={(review) => ACCENT[review.status]}
                    renderRowActions={rowMenu}
                    toolbar={
                        <DataTableToolbar data-testid="reviews-table-toolbar">
                            <DataTableField
                                label="Search"
                                htmlFor="filter-review-search"
                                className="flex-[2_1_300px]"
                            >
                                <DataTableSearch
                                    id="filter-review-search"
                                    value={q ?? ''}
                                    onChange={(value) =>
                                        table.setFilter('q', value || null)
                                    }
                                    placeholder="Search reviewer, Agency or review text…"
                                    className="w-full"
                                    data-testid="input-search-reviews"
                                />
                            </DataTableField>
                            <DataTableField
                                label="Agency"
                                htmlFor="filter-review-agency"
                            >
                                <DataTableSelect<string>
                                    id="filter-review-agency"
                                    value={
                                        agency === null ? 'all' : String(agency)
                                    }
                                    onValueChange={(value) =>
                                        table.setFilter(
                                            'agency',
                                            value === 'all'
                                                ? null
                                                : Number(value),
                                        )
                                    }
                                    options={agencyOptions}
                                    ariaLabel="Filter by Agency"
                                    data-testid="select-review-agency"
                                />
                            </DataTableField>
                            <DataTableField
                                label="Rating"
                                htmlFor="filter-review-rating"
                            >
                                <DataTableSelect<string>
                                    id="filter-review-rating"
                                    value={
                                        rating === null ? 'all' : String(rating)
                                    }
                                    onValueChange={(value) =>
                                        table.setFilter(
                                            'rating',
                                            value === 'all'
                                                ? null
                                                : Number(value),
                                        )
                                    }
                                    options={RATING_OPTIONS}
                                    ariaLabel="Filter by rating"
                                    data-testid="select-review-rating"
                                />
                            </DataTableField>
                            <DataTableField
                                label="Status"
                                htmlFor="filter-review-status"
                            >
                                <DataTableSelect<Filters['status']>
                                    id="filter-review-status"
                                    value={status}
                                    onValueChange={(value) =>
                                        table.setFilter('status', value)
                                    }
                                    options={STATUS_OPTIONS}
                                    ariaLabel="Filter by status"
                                    data-testid="select-review-status"
                                />
                            </DataTableField>
                            <DataTableField
                                label="Sort by"
                                htmlFor="filter-review-sort"
                            >
                                <DataTableSelect<Filters['sort']>
                                    id="filter-review-sort"
                                    value={sort}
                                    onValueChange={(value) =>
                                        table.setFilter('sort', value)
                                    }
                                    options={SORT_OPTIONS}
                                    ariaLabel="Sort reviews"
                                    data-testid="select-review-sort"
                                />
                            </DataTableField>
                            <DataTableRefreshButton
                                onClick={table.reset}
                                data-testid="button-refresh-reviews"
                            />
                        </DataTableToolbar>
                    }
                    pagination={{
                        page: table.page,
                        totalPages: reviews.meta?.last_page ?? 1,
                        onPageChange: (next) => table.setPage(next),
                        alwaysShow: true,
                        label: 'Reviews pagination',
                        testIdPrefix: 'reviews-pagination',
                    }}
                    emptyState={
                        <DashboardEmptyState
                            icon={isFiltered ? SearchX : MessageSquareText}
                            title={
                                isFiltered
                                    ? 'No reviews match your filters'
                                    : 'No reviews yet'
                            }
                            message={
                                isFiltered
                                    ? 'Try a different Agency, rating or status.'
                                    : 'Applicants’ reviews of Agencies will appear here.'
                            }
                            onReset={isFiltered ? table.reset : undefined}
                        />
                    }
                    data-testid="table-reviews"
                />
            </DashboardPage>

            {viewing && (
                <ReviewDetailSheet
                    review={viewing}
                    onClose={() => setViewing(null)}
                    onEdit={() => {
                        setViewing(null);
                        setEditing(viewing);
                    }}
                    onArchive={() => {
                        setViewing(null);
                        openPending('archive', viewing);
                    }}
                />
            )}

            {editing && (
                <ReviewEditDialog
                    key={editing.id}
                    review={editing}
                    actorName={actorName}
                    onClose={() => setEditing(null)}
                />
            )}

            {pending && copy && (
                <ConfirmDialog
                    open
                    onOpenChange={(open) => {
                        if (!open) {
                            setPending(null);
                        }
                    }}
                    title={copy.title}
                    description={copy.description}
                    consequences={
                        pending.kind === 'hide' ? undefined : copy.consequences
                    }
                    confirmLabel={copy.confirmLabel}
                    destructive={copy.destructive}
                    tone={copy.tone}
                    icon={copy.icon}
                    confirmIcon={copy.icon}
                    busy={saving}
                    data-testid={`confirm-review-${pending.kind}`}
                    onConfirm={confirmPending}
                >
                    {pending.kind === 'hide' && (
                        <ModalConsequences items={copy.consequences} amber />
                    )}
                    {pending.kind === 'hide' && (
                        <ModalField
                            label="Reason for hiding"
                            htmlFor="hide-review-reason"
                            error={reasonError ?? undefined}
                            hint="Saved in the audit log. The applicant isn’t told."
                        >
                            <Textarea
                                id="hide-review-reason"
                                required
                                maxLength={500}
                                value={reason}
                                onChange={(event) => {
                                    setReason(event.target.value);
                                    setReasonError(null);
                                }}
                                placeholder="e.g. Mentions a staff member by full name. Waiting for the applicant to edit it."
                                className={cn(
                                    modalTextareaClasses,
                                    'min-h-[88px]',
                                )}
                                data-testid="input-hide-review-reason"
                            />
                        </ModalField>
                    )}
                </ConfirmDialog>
            )}
        </>
    );
}

SystemReviews.layout = {
    breadcrumbs: [
        {
            title: 'Reviews',
            href: system.reviews(),
        },
    ],
};
