import { Link } from '@inertiajs/react';
import type { ReactNode } from 'react';
import {
    BadgeCheck,
    Bookmark,
    Building2,
    CalendarClock,
    Check,
    ChevronRight,
    FileText,
    Landmark,
    MapPin,
    UsersRound,
} from 'lucide-react';
import { FormattedText } from '@/components/formatted-text';
import {
    POSTING_TYPE_LABELS,
    closingLabel,
    closingUrgencyLabel,
} from '@/data/job-attributes';
import { CONFIDENTIAL_EMPLOYER_LABEL } from '@/lib/public-catalog';
import { show as agencyShow } from '@/routes/agencies';
import type {
    PublicJobPostDetail,
    PublicJobPostPreview,
} from '@/types/public-catalog';
import { JOB_FACT_OVERVIEW, JobFacts } from './job-facts';

export type JobDetailPanelProps = {
    /** The browse preview sends a preview; the job profile sends the full detail. */
    job: PublicJobPostPreview | PublicJobPostDetail;
    isSaved: boolean;
    onToggleSaved: () => void;
    /** Where Apply points. Guests are sent to sign in first. */
    applyHref: string;
    /** True once the applicant has an application in for this listing. */
    isApplied?: boolean;
    /** Set when the listing is closed and can no longer receive applications. */
    isClosed?: boolean;
    /**
     * The full listing. Omitted on the listing page itself, where the panel
     * already is the page — and set on the browse split view, where the panel
     * is a preview and needs a way out.
     */
    viewAllHref?: string;
    /**
     * Rendered as a bordered band directly under the header, above the
     * description. On the full listing this is the "Listed by" agency
     * summary; the browse preview omits it because the header there already
     * links to the agency.
     */
    listedBy?: ReactNode;
    /** Status notes shown between the header card and the body on the full listing. */
    notice?: ReactNode;
};

/**
 * The long-form view of a listing. On the jobs page it sits in the sticky
 * right column and links through to the full page; on the job detail page it
 * is the page body.
 */
export function JobDetailPanel({
    job,
    isSaved,
    onToggleSaved,
    applyHref,
    isApplied = false,
    isClosed = false,
    viewAllHref,
    listedBy,
    notice,
}: JobDetailPanelProps) {
    // Only worth saying when the window is short enough to change a plan.
    const urgency = closingUrgencyLabel(job.closingDate ?? undefined);
    /**
     * The preview sits inside a page that already has a heading, so it stays
     * an `h2`. On the listing page the panel *is* the page, so it takes the
     * `h1` — otherwise that page has no top-level heading at all.
     */
    const Heading = viewAllHref ? 'h2' : 'h1';
    // The full listing lays the same pieces out as a header card and two columns.
    const isPage = !viewAllHref;
    const actionHeight = isPage ? 'h-14' : 'h-[52px]';

    const pill = 'rounded-full px-3 py-1.5 text-[13px] font-bold';
    const tiles = [
        { icon: Landmark, label: 'Salary', value: job.salary },
        { icon: MapPin, label: 'Location', value: job.location },
        {
            icon: UsersRound,
            label: 'Slots',
            value: `${job.vacantPositions} ${job.vacantPositions === 1 ? 'position' : 'positions'}`,
        },
        {
            icon: CalendarClock,
            label: 'Apply by',
            value: closingLabel(job.closingDate ?? undefined),
        },
    ];

    const titleBlock = (
        <>
            <div className="flex flex-wrap items-center gap-2">
                <span
                    className={`${pill} bg-[#D9EEEB] text-[#1F6F66]`}
                    data-testid={`badge-pathway-${job.id}`}
                >
                    {job.pathway === 'landbased' ? 'Landbased' : 'Seabased'}
                </span>
                {job.urgent ? (
                    <span
                        className={`${pill} bg-[#FDF0D5] text-[#A86A0C]`}
                        data-testid={`badge-urgent-${job.id}`}
                    >
                        Urgent hiring
                    </span>
                ) : (
                    <span
                        className={`${pill} bg-[#ECEEF2] text-[#4B5B6B]`}
                        data-testid={`badge-posting-type-${job.id}`}
                    >
                        {POSTING_TYPE_LABELS[job.postingType]}
                    </span>
                )}
                <span className="ml-auto text-[13px] text-[#5D7180]">
                    Posted {job.posted}
                </span>
            </div>
            <Heading
                className={`m-0 font-serif leading-[1.15] font-extrabold tracking-[-0.035em] text-[#102A43] ${isPage ? 'text-[clamp(30px,3.6vw,44px)]' : 'text-[32px]'}`}
            >
                {job.title}
            </Heading>
            <div className="flex flex-wrap items-center gap-x-[18px] gap-y-1.5 text-[15px] text-[#17334B]">
                {(job.employerHidden || job.employer) && (
                    <span
                        className={job.employerHidden ? 'italic' : undefined}
                        data-testid={`detail-employer-${job.id}`}
                    >
                        {job.employerHidden
                            ? CONFIDENTIAL_EMPLOYER_LABEL
                            : job.employer}
                    </span>
                )}
                <a
                    href={agencyShow.url(job.agencySlug)}
                    className="inline-flex items-center gap-1.5 font-semibold text-[#1F6F66]"
                >
                    <BadgeCheck size={16} aria-hidden="true" />
                    {job.agency}
                </a>
            </div>
        </>
    );
    const actions = (
        <div className="flex flex-wrap items-center gap-2.5 pt-1">
            {isApplied ? (
                <span
                    className={`inline-flex ${actionHeight} items-center gap-2 rounded-lg bg-[#D9EEEB] px-6 text-base font-bold text-[#1F6F66]`}
                    data-testid={`status-applied-${job.id}`}
                >
                    <Check size={18} aria-hidden="true" /> Applied
                </span>
            ) : (
                <Link
                    className={`inline-flex ${actionHeight} items-center gap-2 rounded-lg bg-[#F3B344] px-[26px] text-base font-bold text-[#102A43] hover:bg-[#E5A32B] aria-disabled:pointer-events-none aria-disabled:opacity-50`}
                    href={applyHref}
                    aria-disabled={isClosed}
                    data-testid={`link-apply-${job.id}`}
                >
                    {isClosed ? 'No longer accepting' : 'Apply now'}
                    {!isClosed && <ChevronRight size={18} aria-hidden="true" />}
                </Link>
            )}
            <button
                type="button"
                className={`inline-flex aspect-square ${actionHeight} items-center justify-center rounded-lg text-[#183B56] hover:bg-[#F3F7F5]`}
                onClick={onToggleSaved}
                aria-label={
                    isSaved
                        ? `Remove ${job.title} from saved jobs`
                        : `Save ${job.title}`
                }
                aria-pressed={isSaved}
                data-testid={`button-detail-bookmark-${job.id}`}
            >
                <Bookmark
                    size={24}
                    fill={isSaved ? 'currentColor' : 'none'}
                    aria-hidden="true"
                />
            </button>
            {viewAllHref && (
                <a
                    className="ml-auto inline-flex min-h-12 items-center gap-1 text-[15px] font-bold text-[#183B56]"
                    href={viewAllHref}
                    data-testid={`link-view-all-${job.id}`}
                >
                    Full details
                    <ChevronRight size={18} aria-hidden="true" />
                </a>
            )}
        </div>
    );
    const factTiles = (
        <dl className="m-0 grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-3">
            {tiles.map(({ icon: Icon, label, value }) => (
                <div
                    key={label}
                    className="flex items-start gap-3 rounded-lg bg-[#F3F7F5] p-4"
                >
                    <Icon
                        size={20}
                        className="mt-0.5 shrink-0 text-[#379F9A]"
                        aria-hidden="true"
                    />
                    <div>
                        <dt className="text-[13px] text-[#5D7180]">{label}</dt>
                        <dd className="mt-0.5 text-[17px] font-bold text-[#102A43]">
                            {value}
                            {label === 'Apply by' && urgency && (
                                <em
                                    className="ml-2 text-[13px] font-bold text-[#A86A0C] not-italic"
                                    data-testid={`closing-soon-${job.id}`}
                                >
                                    {urgency}
                                </em>
                            )}
                        </dd>
                    </div>
                </div>
            ))}
        </dl>
    );
    const body = (
        <div
            className={`job-prose flex flex-col leading-[1.65] text-[#17334B] ${isPage ? 'gap-7 text-base [&_:is(h3,h4)]:text-[22px]' : 'gap-5 text-[15px] [&_:is(h3,h4)]:text-lg'}`}
        >
            {job.jobDescription && (
                <FormattedText
                    value={job.jobDescription}
                    className="text-[length:inherit] text-[#17334B]"
                />
            )}
            <section
                className={`flex flex-col gap-3 ${isPage ? 'border-t border-[#E7ECEC] pt-7' : ''}`}
            >
                <h3>Key facts</h3>
                <JobFacts job={job} omit={JOB_FACT_OVERVIEW} />
            </section>
            {job.requiredDocuments?.length > 0 && (
                <section
                    className="flex gap-3 rounded-lg bg-[#FDF5E3] px-5 py-[18px]"
                    aria-label="Required documents"
                >
                    <FileText
                        size={20}
                        className="mt-0.5 shrink-0 text-[#A86A0C]"
                        aria-hidden="true"
                    />
                    <div>
                        <b className="block text-[#102A43]">
                            Bring for verification
                        </b>
                        <ul className="m-0 list-none p-0">
                            {job.requiredDocuments.map((name) => (
                                <li key={name}>{name}</li>
                            ))}
                        </ul>
                        <p className="m-0 text-sm text-[#5D7180]">
                            Upload a PDF for each document when applying.
                        </p>
                    </div>
                </section>
            )}
            {job.otherRequirements && (
                <section className="flex flex-col gap-1.5">
                    <h3>Other requirements</h3>
                    <FormattedText
                        value={job.otherRequirements}
                        className="text-[length:inherit] text-[#17334B]"
                    />
                </section>
            )}
            {job.applicationInstructions && (
                <section className="flex flex-col gap-1.5">
                    <h3>How to apply</h3>
                    <FormattedText
                        value={job.applicationInstructions}
                        className="text-[length:inherit] text-[#17334B]"
                    />
                </section>
            )}
        </div>
    );

    if (isPage) {
        return (
            <>
                <header
                    className="flex flex-col gap-5 rounded-lg border border-[#DBE3E5] bg-white p-[clamp(20px,3vw,36px)]"
                    data-testid={`panel-job-detail-${job.id}`}
                >
                    {titleBlock}
                    {factTiles}
                    {actions}
                </header>
                {notice}
                <div className="flex flex-wrap items-start gap-6">
                    <article className="min-w-0 flex-[999_1_560px] rounded-lg border border-[#DBE3E5] bg-white p-[clamp(20px,3vw,36px)]">
                        {body}
                    </article>
                    {listedBy && (
                        <aside className="flex flex-[1_1_300px] flex-col gap-4">
                            {listedBy}
                        </aside>
                    )}
                </div>
            </>
        );
    }

    return (
        <article
            className="flex min-w-0 flex-col overflow-hidden rounded-lg border border-[#DBE3E5] bg-white"
            data-testid={`panel-job-detail-${job.id}`}
        >
            <header className="flex flex-col gap-4 border-b border-[#E7ECEC] px-8 pt-7 pb-6">
                {titleBlock}
                {actions}
            </header>
            <div className="px-8 py-6">{factTiles}</div>
            <div className="px-8 pt-1 pb-7">{body}</div>
            <div className="mx-8 mb-7 flex flex-wrap items-center gap-x-4 gap-y-3 rounded-lg border border-[#DBE3E5] bg-white px-5 py-4">
                <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-lg bg-[#102A43] text-[#F3B344]">
                    <Building2 size={20} aria-hidden="true" />
                </span>
                <div className="flex flex-[1_1_200px] flex-col">
                    <span className="text-[13px] text-[#5D7180]">
                        Listed by
                    </span>
                    <b className="text-base text-[#102A43]">{job.agency}</b>
                </div>
                <a
                    href={agencyShow.url(job.agencySlug)}
                    className="inline-flex min-h-12 items-center gap-1 text-[15px] font-bold text-[#183B56]"
                >
                    View agency
                    <ChevronRight size={18} aria-hidden="true" />
                </a>
            </div>
        </article>
    );
}
