import { Head, router } from '@inertiajs/react';
import {
    ArrowRight,
    BadgeCheck,
    BriefcaseBusiness,
    Building2,
    Check,
    Clock3,
    ExternalLink,
    Facebook,
    Instagram,
    Mail,
    MapPin,
    MessageCircle,
    MessageSquare,
    Phone,
    Ship,
    Star,
    UsersRound,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Pagination } from '@/components/pagination';
import { AgencyLogo } from '@/components/site/agency-logo';
import { JobCard } from '@/components/site/job-card';
import { NotFound } from '@/components/site/not-found';
import {
    ApplicationsProvider,
    useApplications,
} from '@/contexts/applications-context';
import type {
    PublicAgencyProfile,
    PublicAgencyReview,
    PublicJobPostCard,
} from '@/types/public-catalog';
import { StarRating } from '@/components/site/star-rating';
import { Button } from '@/components/ui/button';
import { useUrlState } from '@/hooks/use-url-state';

type ProfileTab = 'overview' | 'jobs' | 'reviews';

const reviewInputClasses =
    'w-full rounded-md border border-[var(--line)] bg-[var(--cream)] px-4 py-3 text-sm text-[var(--ink)] outline-none transition focus:border-[var(--teal)] focus:ring-2 focus:ring-[var(--teal)] focus:ring-offset-2 focus:ring-offset-white';

const reviewLabelClasses =
    'mb-2 block text-xs font-semibold uppercase tracking-[0.08em] text-[var(--navy)]';

function XIcon({ size }: { size: number }) {
    return (
        <svg
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="currentColor"
            aria-hidden="true"
        >
            <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817-5.967 6.817H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231 5.45-6.231Zm-1.161 17.52h1.833L7.084 4.126H5.117L17.083 19.77Z" />
        </svg>
    );
}

function SocialLinks({
    social,
    compact = false,
}: {
    social: PublicAgencyProfile['social'];
    compact?: boolean;
}) {
    const links = [
        {
            href: social.facebook,
            label: 'Facebook',
            testId: 'link-agency-facebook',
            icon: <Facebook size={compact ? 16 : 17} aria-hidden="true" />,
        },
        {
            href: social.instagram,
            label: 'Instagram',
            testId: 'link-agency-instagram',
            icon: <Instagram size={compact ? 16 : 17} aria-hidden="true" />,
        },
        {
            href: social.x,
            label: 'X',
            testId: 'link-agency-x',
            icon: <XIcon size={compact ? 16 : 17} />,
        },
    ];

    return (
        <div className={`flex items-center gap-2 ${compact ? '' : 'mt-5'}`}>
            {links.map(
                ({ href, label, testId, icon }) =>
                    href && (
                        <a
                            key={label}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--line)] bg-white text-[var(--teal)] transition outline-none hover:border-[var(--teal)] hover:bg-[var(--teal-light)] focus:ring-2 focus:ring-[var(--teal)] focus:ring-offset-2"
                            href={href}
                            target="_blank"
                            rel="noreferrer"
                            aria-label={`Visit agency ${label}`}
                            data-testid={compact ? `${testId}-compact` : testId}
                        >
                            {icon}
                        </a>
                    ),
            )}
        </div>
    );
}

type RatingSummary = {
    average: number | null;
    total: number;
    /** Star (1–5) → number of reviews. */
    distribution: Record<string, number>;
};

type ReviewPage = {
    data: PublicAgencyReview[];
    page: number;
    totalPages: number;
    total: number;
};

type AgencyProfileProps =
    | { agency: null }
    | {
          agency: PublicAgencyProfile;
          jobs: PublicJobPostCard[];
          ratingSummary: RatingSummary;
          reviews: ReviewPage;
      };

/** A review written on this page. It lives in local state only until reload. */
type LocalReview = {
    reviewer: string;
    rating: number;
    date: string;
    comment: string;
};

export default function AgencyProfilePage(props: AgencyProfileProps) {
    if (props.agency === null) {
        return <NotFound />;
    }

    return (
        <ApplicationsProvider>
            <AgencyProfile {...props} />
        </ApplicationsProvider>
    );
}

function AgencyProfile({
    agency,
    jobs: agencyJobs,
    ratingSummary,
    reviews: reviewPage,
}: Exclude<AgencyProfileProps, { agency: null }>) {
    const [activeTab, setActiveTab] = useUrlState<ProfileTab>(
        'tab',
        'overview',
    );
    const [selectedJobId, setSelectedJobId] = useState('');
    const { isSaved, toggleSaved } = useApplications();
    const [currentPage, setCurrentPage] = useUrlState('page', 1);
    const [submittedReviews, setSubmittedReviews] = useState<LocalReview[]>([]);
    const [selectedRating, setSelectedRating] = useState(0);
    const [hoverRating, setHoverRating] = useState(0);
    const [reviewComment, setReviewComment] = useState('');
    const [reviewError, setReviewError] = useState('');
    const [reviewSuccess, setReviewSuccess] = useState('');

    const jobsPerPage = 5;
    const totalPages = Math.max(1, Math.ceil(agencyJobs.length / jobsPerPage));
    const paginatedJobs = agencyJobs.slice(
        (currentPage - 1) * jobsPerPage,
        currentPage * jobsPerPage,
    );
    const overviewJobs = agencyJobs.slice(0, 3);
    const storedReviews = reviewPage.data;
    const overviewReviews = storedReviews.slice(0, 3);
    const reviewCount = ratingSummary.total;
    const averageRating = ratingSummary.average ?? 0;
    const ratingDisplay =
        ratingSummary.average === null
            ? 'New'
            : ratingSummary.average.toFixed(1);
    const ratingBreakdown = [5, 4, 3, 2, 1].map((star) => {
        const count = ratingSummary.distribution[String(star)] ?? 0;

        return {
            star,
            percentage: reviewCount
                ? Math.round((count / reviewCount) * 100)
                : 0,
        };
    });
    const contact = agency.contact;
    const primaryHref =
        agency.social.website ??
        (contact.email ? `mailto:${contact.email}` : null);

    const changeJobPage = (page: number) => {
        setCurrentPage(Math.min(Math.max(page, 1), totalPages));
        setSelectedJobId('');
    };

    /**
     * Reviews page through the server as a partial reload, which keeps
     * component state (the active tab) and the scroll position.
     */
    const changeReviewPage = (page: number) => {
        router.reload({
            data: {
                reviews_page: Math.min(
                    Math.max(page, 1),
                    reviewPage.totalPages,
                ),
            },
            only: ['reviews'],
        });
    };

    const handleReviewSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setReviewError('');
        setReviewSuccess('');

        if (!selectedRating || !reviewComment.trim()) {
            setReviewError(
                'Please select a star rating and share a comment before submitting.',
            );
            return;
        }

        const date = new Intl.DateTimeFormat('en-US', {
            month: 'long',
            year: 'numeric',
        }).format(new Date());

        // Not persisted: the review Action (with the "applied first" rule)
        // does not exist yet, so this stays in local state until reload.
        setSubmittedReviews((current) => [
            {
                reviewer: 'Anonymous',
                rating: selectedRating,
                date,
                comment: reviewComment.trim(),
            },
            ...current,
        ]);
        setReviewComment('');
        setSelectedRating(0);
        setHoverRating(0);
        setReviewSuccess(
            'Thanks for sharing your experience with this agency.',
        );
    };

    const reviewCard = (
        review: PublicAgencyReview | LocalReview,
        heading: 'h3' | 'h4',
        isLocal = false,
    ) => {
        const Heading = heading;

        return (
            <article
                className="rounded-md border border-[var(--line)] bg-white p-6 shadow-sm"
                key={
                    'id' in review
                        ? review.id
                        : `local-${review.date}-${review.comment}`
                }
            >
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                        <Heading className="font-semibold text-[var(--navy)]">
                            {review.reviewer}
                        </Heading>
                        <p className="mt-1 text-xs text-[var(--slate)]">
                            {review.date}
                            {isLocal &&
                                ' · Not saved yet — visible only to you'}
                        </p>
                    </div>
                    <StarRating rating={review.rating} />
                </div>
                <p className="mt-4 text-sm leading-7 text-[var(--slate)]">
                    {review.comment}
                </p>
            </article>
        );
    };

    return (
        <>
            <Head title={`${agency.name} | OPAP Jobs Abroad`} />

            <div className="bg-[var(--cream)] px-[clamp(16px,4vw,32px)] pt-8 pb-[72px]">
                <div className="mx-auto max-w-[1152px]">
                    <section
                        aria-label="Agency summary"
                        className="overflow-hidden rounded-lg border border-[#DBE3E5] bg-white"
                    >
                        <div className="flex flex-col gap-6 p-[clamp(20px,3vw,36px)]">
                            <div className="flex flex-wrap items-center gap-x-7 gap-y-5">
                                <AgencyLogo
                                    logoUrl={agency.logoUrl}
                                    name={agency.name}
                                    className="aspect-square w-[clamp(72px,8vw,104px)] shrink-0 rounded-xl bg-[#102A43]"
                                    tone="amber"
                                />
                                <div className="flex flex-[1_1_380px] flex-col gap-2.5">
                                    <div className="flex flex-wrap gap-2">
                                        {agency.verified && (
                                            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#D9EEEB] px-3 py-1.5 text-[13px] font-bold text-[#1F6F66]">
                                                <BadgeCheck
                                                    size={15}
                                                    aria-hidden="true"
                                                />
                                                DMW verified
                                            </span>
                                        )}
                                        <span
                                            className="rounded-full bg-[#ECEEF2] px-3 py-1.5 text-[13px] font-bold text-[#4B5B6B]"
                                            data-testid="badge-pathway"
                                        >
                                            {agency.pathway === 'landbased'
                                                ? 'Landbased'
                                                : 'Seabased'}
                                        </span>
                                        {agency.topHirer && (
                                            <span className="rounded-full bg-[#FDF0D5] px-3 py-1.5 text-[13px] font-bold text-[#A86A0C]">
                                                Top hirer
                                            </span>
                                        )}
                                    </div>
                                    <h1 className="m-0 font-serif text-[clamp(30px,3.6vw,44px)] leading-[1.1] font-extrabold tracking-[-0.04em] text-[#102A43]">
                                        {agency.name}
                                    </h1>
                                    <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-base text-[#17334B]">
                                        <span className="inline-flex items-center gap-1.5">
                                            <MapPin
                                                size={18}
                                                className="text-[#379F9A]"
                                                aria-hidden="true"
                                            />
                                            {agency.location}
                                        </span>
                                        <span data-testid="text-agency-rating">
                                            {ratingSummary.average === null ? (
                                                'No reviews yet'
                                            ) : (
                                                <>
                                                    <span className="text-[#C98A12]">
                                                        ★
                                                    </span>{' '}
                                                    {ratingDisplay} ·{' '}
                                                    {reviewCount}{' '}
                                                    {reviewCount === 1
                                                        ? 'review'
                                                        : 'reviews'}
                                                </>
                                            )}
                                        </span>
                                    </div>
                                </div>
                                {primaryHref && (
                                    <a
                                        className="inline-flex h-[52px] items-center gap-2 rounded-lg border-2 border-[#183B56] px-[22px] text-base font-bold text-[#183B56] hover:bg-[#F3F7F5]"
                                        href={primaryHref}
                                        target={
                                            agency.social.website
                                                ? '_blank'
                                                : undefined
                                        }
                                        rel={
                                            agency.social.website
                                                ? 'noreferrer'
                                                : undefined
                                        }
                                    >
                                        {agency.social.website
                                            ? 'Visit website'
                                            : 'Message agency'}
                                        {agency.social.website ? (
                                            <ExternalLink
                                                size={18}
                                                aria-hidden="true"
                                            />
                                        ) : (
                                            <MessageCircle
                                                size={18}
                                                aria-hidden="true"
                                            />
                                        )}
                                    </a>
                                )}
                            </div>
                            <dl className="m-0 grid grid-cols-[repeat(auto-fit,minmax(170px,1fr))] gap-3">
                                <div className="rounded-lg bg-[#F3F7F5] p-4">
                                    <dt className="text-[13px] text-[#5D7180]">
                                        Open jobs
                                    </dt>
                                    <dd className="mt-0.5 font-serif text-2xl font-extrabold text-[#102A43]">
                                        {agency.jobs}
                                    </dd>
                                </div>
                                <div className="rounded-lg bg-[#F3F7F5] p-4">
                                    <dt className="text-[13px] text-[#5D7180]">
                                        Workers hired
                                    </dt>
                                    <dd className="mt-0.5 font-serif text-2xl font-extrabold text-[#102A43]">
                                        {agency.hiredCount}
                                    </dd>
                                </div>
                                <div className="rounded-lg bg-[#F3F7F5] p-4">
                                    <dt className="text-[13px] text-[#5D7180]">
                                        In operation
                                    </dt>
                                    <dd className="mt-0.5 font-serif text-2xl font-extrabold text-[#102A43]">
                                        {agency.yearsInOperation
                                            ? `${agency.yearsInOperation} years`
                                            : '—'}
                                    </dd>
                                </div>
                                <div className="rounded-lg bg-[#F3F7F5] p-4">
                                    <dt className="text-[13px] text-[#5D7180]">
                                        DMW licence
                                    </dt>
                                    <dd className="mt-1.5 text-base font-bold text-[#102A43]">
                                        {agency.license}
                                    </dd>
                                </div>
                            </dl>
                        </div>
                        <nav
                            className="border-t border-[#E7ECEC] px-[clamp(12px,2.5vw,28px)]"
                            aria-label="Agency profile sections"
                        >
                            <div
                                className="flex gap-1 overflow-x-auto"
                                role="tablist"
                                aria-label="Agency profile tabs"
                            >
                                {[
                                    {
                                        id: 'overview' as const,
                                        label: 'Overview',
                                    },
                                    {
                                        id: 'jobs' as const,
                                        label: `Jobs (${agency.jobs})`,
                                    },
                                    {
                                        id: 'reviews' as const,
                                        label: `Reviews (${reviewCount})`,
                                    },
                                ].map((tab) => (
                                    <button
                                        key={tab.id}
                                        className={`h-14 shrink-0 px-3.5 text-base! outline-none focus-visible:ring-2 focus-visible:ring-[#379F9A] ${
                                            activeTab === tab.id
                                                ? 'font-bold! text-[#102A43] shadow-[inset_0_-3px_0_#379F9A]'
                                                : 'font-semibold! text-[#5D7180] hover:text-[#102A43]'
                                        }`}
                                        type="button"
                                        id={`tab-${tab.id}`}
                                        role="tab"
                                        aria-selected={activeTab === tab.id}
                                        aria-controls={`panel-${tab.id}`}
                                        onClick={() => setActiveTab(tab.id)}
                                        data-testid={`tab-${tab.id}`}
                                    >
                                        {tab.label}
                                    </button>
                                ))}
                            </div>
                        </nav>
                    </section>

                    <div className="mt-6 grid gap-12 lg:mt-8 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start lg:gap-16">
                        <div className="min-w-0">
                            {activeTab === 'overview' && (
                                <div
                                    id="panel-overview"
                                    role="tabpanel"
                                    aria-labelledby="tab-overview"
                                    tabIndex={0}
                                    className="outline-none"
                                >
                                    <section
                                        id="agency-overview"
                                        className="pt-6 lg:pt-8"
                                        aria-labelledby="agency-overview-title"
                                    >
                                        <h2
                                            id="agency-overview-title"
                                            className="font-serif text-4xl font-bold tracking-[-0.06em] text-[var(--navy)] sm:text-5xl"
                                        >
                                            A clearer way to move forward.
                                        </h2>
                                        <p className="mt-6 max-w-3xl text-base leading-8 text-[var(--slate)]">
                                            {agency.about ??
                                                'This agency has not published a description yet.'}
                                        </p>

                                        <div className="mt-9 overflow-hidden rounded-md border border-[var(--line)] bg-white shadow-sm">
                                            <div className="grid sm:grid-cols-3">
                                                <div className="border-b border-[var(--line)] p-5 sm:border-r sm:border-b-0">
                                                    <p className="font-mono text-[10px] font-bold tracking-[0.12em] text-[var(--teal)] uppercase">
                                                        Years in operation
                                                    </p>
                                                    <p className="mt-2 text-2xl font-bold text-[var(--navy)]">
                                                        {agency.yearsInOperation ??
                                                            '—'}
                                                    </p>
                                                </div>
                                                <div className="border-b border-[var(--line)] p-5 sm:border-r sm:border-b-0">
                                                    <p className="font-mono text-[10px] font-bold tracking-[0.12em] text-[var(--teal)] uppercase">
                                                        DMW license
                                                    </p>
                                                    <p className="mt-2 text-sm leading-6 font-semibold text-[var(--navy)]">
                                                        {agency.license}
                                                    </p>
                                                </div>
                                                <div className="p-5">
                                                    <p className="font-mono text-[10px] font-bold tracking-[0.12em] text-[var(--teal)] uppercase">
                                                        Pathway
                                                    </p>
                                                    <p className="mt-2 text-sm font-semibold text-[var(--navy)]">
                                                        {agency.pathway ===
                                                        'landbased'
                                                            ? 'Landbased'
                                                            : 'Seabased'}
                                                    </p>
                                                </div>
                                            </div>

                                            <div className="border-t border-[var(--line)] p-6 sm:p-8">
                                                <div className="flex flex-wrap items-center justify-between gap-4">
                                                    <h3 className="font-serif text-2xl font-bold tracking-[-0.04em] text-[var(--navy)]">
                                                        Contact and social
                                                    </h3>
                                                    <SocialLinks
                                                        social={agency.social}
                                                    />
                                                </div>
                                                <div className="mt-7 grid gap-5 sm:grid-cols-3">
                                                    {contact.phone && (
                                                        <a
                                                            className="flex items-start gap-3 text-sm leading-6 text-[var(--slate)] outline-none hover:text-[var(--navy)] focus:ring-2 focus:ring-[var(--teal)]"
                                                            href={`tel:${contact.phone.replaceAll(' ', '')}`}
                                                        >
                                                            <Phone
                                                                size={18}
                                                                className="mt-1 shrink-0 text-[var(--teal)]"
                                                                aria-hidden="true"
                                                            />
                                                            <span>
                                                                {contact.phone}
                                                            </span>
                                                        </a>
                                                    )}
                                                    {contact.email && (
                                                        <a
                                                            className="flex items-start gap-3 text-sm leading-6 text-[var(--slate)] outline-none hover:text-[var(--navy)] focus:ring-2 focus:ring-[var(--teal)]"
                                                            href={`mailto:${contact.email}`}
                                                        >
                                                            <Mail
                                                                size={18}
                                                                className="mt-1 shrink-0 text-[var(--teal)]"
                                                                aria-hidden="true"
                                                            />
                                                            <span className="break-all">
                                                                {contact.email}
                                                            </span>
                                                        </a>
                                                    )}
                                                    <div className="flex items-start gap-3 text-sm leading-6 text-[var(--slate)]">
                                                        <MapPin
                                                            size={18}
                                                            className="mt-1 shrink-0 text-[var(--teal)]"
                                                            aria-hidden="true"
                                                        />
                                                        <span>
                                                            {contact.address ??
                                                                agency.location}
                                                        </span>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>

                                        <section
                                            className="mt-12"
                                            aria-labelledby="overview-jobs-preview-title"
                                            data-testid="section-overview-jobs-preview"
                                        >
                                            <div className="flex flex-wrap items-end justify-between gap-4">
                                                <div>
                                                    <h3
                                                        id="overview-jobs-preview-title"
                                                        className="font-serif text-3xl font-bold tracking-[-0.05em] text-[var(--navy)] sm:text-4xl"
                                                    >
                                                        Open{' '}
                                                        {agency.pathway ===
                                                        'landbased'
                                                            ? 'Landbased'
                                                            : 'Seabased'}{' '}
                                                        Positions
                                                    </h3>
                                                </div>
                                                <span className="font-mono text-xs tracking-[0.1em] text-[var(--slate)] uppercase">
                                                    {agency.jobs} verified roles
                                                </span>
                                            </div>
                                            <div className="mt-7 space-y-3">
                                                {overviewJobs.length > 0 ? (
                                                    overviewJobs.map(
                                                        (job, index) => (
                                                            <JobCard
                                                                key={`overview-${job.id}`}
                                                                job={job}
                                                                isSelected={
                                                                    selectedJobId ===
                                                                        job.id ||
                                                                    (index ===
                                                                        0 &&
                                                                        !selectedJobId)
                                                                }
                                                                isSaved={isSaved(
                                                                    job.id,
                                                                )}
                                                                onSelect={() =>
                                                                    setSelectedJobId(
                                                                        job.id,
                                                                    )
                                                                }
                                                                onToggleSaved={() =>
                                                                    toggleSaved(
                                                                        job.id,
                                                                    )
                                                                }
                                                                testId={`card-overview-job-${job.id}`}
                                                            />
                                                        ),
                                                    )
                                                ) : (
                                                    <div className="rounded-md border border-[var(--line)] bg-white p-8 text-center shadow-sm">
                                                        <BriefcaseBusiness
                                                            className="mx-auto text-[var(--teal)]"
                                                            size={28}
                                                            aria-hidden="true"
                                                        />
                                                        <h4 className="mt-4 font-serif text-2xl font-bold text-[var(--navy)]">
                                                            No open roles right
                                                            now.
                                                        </h4>
                                                        <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[var(--slate)]">
                                                            Check back soon or
                                                            explore other
                                                            verified agencies on
                                                            OPAP Jobs Abroad.
                                                        </p>
                                                    </div>
                                                )}
                                            </div>
                                            {agencyJobs.length > 3 && (
                                                <div className="mt-6 flex justify-center">
                                                    <button
                                                        className="text-sm font-semibold text-[var(--teal)] underline decoration-[var(--teal)] decoration-2 underline-offset-4 transition outline-none hover:text-[var(--navy)] focus:ring-2 focus:ring-[var(--teal)] focus:ring-offset-2 focus:ring-offset-[var(--cream)]"
                                                        type="button"
                                                        data-testid="button-overview-show-all-jobs"
                                                        onClick={() =>
                                                            setActiveTab('jobs')
                                                        }
                                                    >
                                                        Show other jobs
                                                    </button>
                                                </div>
                                            )}
                                        </section>

                                        <section
                                            className="mt-12"
                                            aria-labelledby="overview-reviews-preview-title"
                                            data-testid="section-overview-reviews-preview"
                                        >
                                            <div className="flex flex-wrap items-end justify-between gap-4">
                                                <div>
                                                    <h3
                                                        id="overview-reviews-preview-title"
                                                        className="font-serif text-3xl font-bold tracking-[-0.05em] text-[var(--navy)] sm:text-4xl"
                                                    >
                                                        Ratings &amp; Reviews
                                                    </h3>
                                                </div>
                                                <span className="font-mono text-xs tracking-[0.1em] text-[var(--slate)] uppercase">
                                                    {reviewCount} candidate{' '}
                                                    {reviewCount === 1
                                                        ? 'review'
                                                        : 'reviews'}
                                                </span>
                                            </div>
                                            <div className="mt-7 space-y-4">
                                                {overviewReviews.map((review) =>
                                                    reviewCard(review, 'h4'),
                                                )}
                                                {overviewReviews.length ===
                                                    0 && (
                                                    <div className="rounded-md border border-[var(--line)] bg-white p-6 text-sm leading-7 text-[var(--slate)] shadow-sm">
                                                        No candidate reviews
                                                        yet.
                                                    </div>
                                                )}
                                            </div>
                                            {reviewCount > 3 && (
                                                <div className="mt-6 flex justify-center">
                                                    <button
                                                        className="inline-flex items-center gap-2 rounded-md border border-[var(--line)] bg-white px-4 py-2.5 text-sm font-semibold text-[var(--navy)] transition outline-none hover:border-[var(--teal)] hover:text-[var(--teal)] focus:ring-2 focus:ring-[var(--teal)] focus:ring-offset-2 focus:ring-offset-[var(--cream)]"
                                                        type="button"
                                                        data-testid="button-overview-show-other-reviews"
                                                        onClick={() =>
                                                            setActiveTab(
                                                                'reviews',
                                                            )
                                                        }
                                                    >
                                                        Show other reviews{' '}
                                                        <ArrowRight
                                                            size={16}
                                                            aria-hidden="true"
                                                        />
                                                    </button>
                                                </div>
                                            )}
                                        </section>
                                    </section>
                                </div>
                            )}

                            {activeTab === 'jobs' && (
                                <div
                                    id="panel-jobs"
                                    role="tabpanel"
                                    aria-labelledby="tab-jobs"
                                    tabIndex={0}
                                    className="mx-auto max-w-4xl outline-none"
                                >
                                    <section
                                        id="agency-jobs"
                                        className="mt-0"
                                        aria-labelledby="agency-jobs-title"
                                        data-testid="section-agency-jobs"
                                    >
                                        <div className="flex flex-wrap items-end justify-between gap-4">
                                            <div>
                                                <h2
                                                    id="agency-jobs-title"
                                                    className="font-serif text-3xl font-bold tracking-[-0.05em] text-[var(--navy)] sm:text-4xl"
                                                >
                                                    Open{' '}
                                                    {agency.pathway ===
                                                    'landbased'
                                                        ? 'Landbased'
                                                        : 'Seabased'}{' '}
                                                    Positions
                                                </h2>
                                            </div>
                                            <span className="font-mono text-xs tracking-[0.1em] text-[var(--slate)] uppercase">
                                                {agency.jobs} verified roles
                                            </span>
                                        </div>
                                        <div className="mt-7 space-y-3">
                                            {agencyJobs.length > 0 ? (
                                                paginatedJobs.map(
                                                    (job, index) => (
                                                        <JobCard
                                                            key={job.id}
                                                            job={job}
                                                            isSelected={
                                                                selectedJobId ===
                                                                    job.id ||
                                                                (index === 0 &&
                                                                    !selectedJobId)
                                                            }
                                                            isSaved={isSaved(
                                                                job.id,
                                                            )}
                                                            onSelect={() =>
                                                                setSelectedJobId(
                                                                    job.id,
                                                                )
                                                            }
                                                            onToggleSaved={() =>
                                                                toggleSaved(
                                                                    job.id,
                                                                )
                                                            }
                                                            testId={`card-agency-job-${job.id}`}
                                                        />
                                                    ),
                                                )
                                            ) : (
                                                <div className="rounded-md border border-[var(--line)] bg-white p-8 text-center shadow-sm">
                                                    <BriefcaseBusiness
                                                        className="mx-auto text-[var(--teal)]"
                                                        size={28}
                                                        aria-hidden="true"
                                                    />
                                                    <h3 className="mt-4 font-serif text-2xl font-bold text-[var(--navy)]">
                                                        No open roles right now.
                                                    </h3>
                                                    <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[var(--slate)]">
                                                        Check back soon or
                                                        explore other verified
                                                        agencies on OPAP Job
                                                        Abroad.
                                                    </p>
                                                </div>
                                            )}
                                        </div>
                                        <Pagination
                                            page={currentPage}
                                            totalPages={totalPages}
                                            label="Agency jobs pagination"
                                            testIdPrefix="jobs-page"
                                            onPageChange={changeJobPage}
                                        />
                                    </section>
                                </div>
                            )}

                            {activeTab === 'reviews' && (
                                <div
                                    id="panel-reviews"
                                    role="tabpanel"
                                    aria-labelledby="tab-reviews"
                                    tabIndex={0}
                                    className="mx-auto max-w-4xl outline-none"
                                >
                                    <section
                                        id="agency-reviews"
                                        className="mt-0"
                                        aria-labelledby="agency-reviews-title"
                                        data-testid="section-agency-reviews"
                                    >
                                        <div className="flex flex-wrap items-end justify-between gap-4">
                                            <div>
                                                <h2
                                                    id="agency-reviews-title"
                                                    className="font-serif text-3xl font-bold tracking-[-0.05em] text-[var(--navy)] sm:text-4xl"
                                                >
                                                    What candidates say.
                                                </h2>
                                            </div>
                                            <div className="flex items-center gap-3">
                                                <StarRating
                                                    rating={averageRating}
                                                />
                                                <span className="font-semibold text-[var(--navy)]">
                                                    {ratingDisplay} overall
                                                </span>
                                            </div>
                                        </div>
                                        <form
                                            className="mt-7 rounded-md border border-[var(--line)] bg-white p-6 shadow-sm sm:p-8"
                                            onSubmit={handleReviewSubmit}
                                            noValidate
                                        >
                                            <h3 className="font-serif text-2xl font-bold tracking-[-0.04em] text-[var(--navy)]">
                                                Rate this agency
                                            </h3>
                                            <div
                                                className="mt-5 flex items-center gap-1"
                                                role="radiogroup"
                                                aria-label="Choose a rating from one to five stars"
                                                onMouseLeave={() =>
                                                    setHoverRating(0)
                                                }
                                            >
                                                {Array.from(
                                                    { length: 5 },
                                                    (_, index) => index + 1,
                                                ).map((star) => {
                                                    const activeRating =
                                                        hoverRating ||
                                                        selectedRating;

                                                    return (
                                                        <button
                                                            className="rounded-sm p-1 text-[var(--amber)] transition outline-none hover:scale-110 focus:ring-2 focus:ring-[var(--teal)]"
                                                            key={star}
                                                            type="button"
                                                            role="radio"
                                                            aria-checked={
                                                                selectedRating ===
                                                                star
                                                            }
                                                            aria-label={`${star} star${star === 1 ? '' : 's'}`}
                                                            data-testid={`star-rating-${star}`}
                                                            onClick={() => {
                                                                setSelectedRating(
                                                                    star,
                                                                );
                                                                setReviewError(
                                                                    '',
                                                                );
                                                                setReviewSuccess(
                                                                    '',
                                                                );
                                                            }}
                                                            onMouseEnter={() =>
                                                                setHoverRating(
                                                                    star,
                                                                )
                                                            }
                                                            onKeyDown={(
                                                                event,
                                                            ) => {
                                                                if (
                                                                    event.key ===
                                                                        'ArrowRight' ||
                                                                    event.key ===
                                                                        'ArrowUp'
                                                                ) {
                                                                    event.preventDefault();
                                                                    setSelectedRating(
                                                                        Math.min(
                                                                            5,
                                                                            star +
                                                                                1,
                                                                        ),
                                                                    );
                                                                }
                                                                if (
                                                                    event.key ===
                                                                        'ArrowLeft' ||
                                                                    event.key ===
                                                                        'ArrowDown'
                                                                ) {
                                                                    event.preventDefault();
                                                                    setSelectedRating(
                                                                        Math.max(
                                                                            1,
                                                                            star -
                                                                                1,
                                                                        ),
                                                                    );
                                                                }
                                                            }}
                                                        >
                                                            <Star
                                                                size={26}
                                                                fill={
                                                                    star <=
                                                                    activeRating
                                                                        ? 'currentColor'
                                                                        : 'none'
                                                                }
                                                                aria-hidden="true"
                                                            />
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                            <div className="mt-6">
                                                <div>
                                                    <label
                                                        className={
                                                            reviewLabelClasses
                                                        }
                                                        htmlFor="review-comment"
                                                    >
                                                        Your experience
                                                    </label>
                                                    <textarea
                                                        className={`${reviewInputClasses} min-h-32 resize-y`}
                                                        id="review-comment"
                                                        value={reviewComment}
                                                        onChange={(event) => {
                                                            setReviewComment(
                                                                event.target
                                                                    .value,
                                                            );
                                                            setReviewError('');
                                                            setReviewSuccess(
                                                                '',
                                                            );
                                                        }}
                                                        placeholder="Share details of your experience with this agency..."
                                                        data-testid="textarea-review-comment"
                                                    />
                                                </div>
                                            </div>
                                            {(reviewError || reviewSuccess) && (
                                                <div
                                                    className={`mt-5 flex items-start gap-3 rounded-md border px-4 py-3 text-sm leading-6 ${
                                                        reviewError
                                                            ? 'border-[var(--amber)] bg-[var(--cream)] text-[var(--navy)]'
                                                            : 'border-[var(--teal)] bg-[var(--teal-light)] text-[var(--navy)]'
                                                    }`}
                                                    role="status"
                                                >
                                                    {reviewError ? (
                                                        <MessageSquare
                                                            className="mt-1 shrink-0"
                                                            size={16}
                                                            aria-hidden="true"
                                                        />
                                                    ) : (
                                                        <Check
                                                            className="mt-1 shrink-0"
                                                            size={16}
                                                            aria-hidden="true"
                                                        />
                                                    )}
                                                    <span
                                                        data-testid={
                                                            reviewSuccess
                                                                ? 'text-review-success'
                                                                : undefined
                                                        }
                                                    >
                                                        {reviewError ||
                                                            reviewSuccess}
                                                    </span>
                                                </div>
                                            )}
                                            <Button
                                                variant="primary"
                                                size="md"
                                                className="mt-6 ml-auto"
                                                type="submit"
                                                disabled={!selectedRating}
                                                data-testid="button-submit-review"
                                            >
                                                Write a Review
                                            </Button>
                                        </form>
                                        <div className="mt-7 space-y-4">
                                            {submittedReviews.map((review) =>
                                                reviewCard(review, 'h3', true),
                                            )}
                                            {storedReviews.map((review) =>
                                                reviewCard(review, 'h3'),
                                            )}
                                            {storedReviews.length === 0 &&
                                                submittedReviews.length ===
                                                    0 && (
                                                    <div className="rounded-md border border-[var(--line)] bg-white p-6 text-sm leading-7 text-[var(--slate)] shadow-sm">
                                                        No candidate reviews
                                                        yet.
                                                    </div>
                                                )}
                                        </div>
                                        <Pagination
                                            page={reviewPage.page}
                                            totalPages={reviewPage.totalPages}
                                            label="Agency reviews pagination"
                                            testIdPrefix="reviews-page"
                                            onPageChange={changeReviewPage}
                                        />
                                    </section>
                                </div>
                            )}
                        </div>

                        <aside
                            className="hidden space-y-5 lg:sticky lg:top-[146px] lg:block"
                            aria-label="Agency quick facts"
                        >
                            <div
                                className="rounded-md border border-[var(--line)] bg-white p-6 shadow-sm"
                                data-testid="card-quick-facts"
                            >
                                <h2 className="font-serif text-2xl font-bold tracking-[-0.04em] text-[var(--navy)]">
                                    Quick Facts
                                </h2>
                                <div className="mt-6 space-y-5">
                                    <div className="flex gap-3">
                                        <MapPin
                                            size={18}
                                            className="mt-1 shrink-0 text-[var(--teal)]"
                                            aria-hidden="true"
                                        />
                                        <div>
                                            <p className="font-mono text-[10px] font-bold tracking-[0.1em] text-[var(--slate)] uppercase">
                                                Headquarters
                                            </p>
                                            <p className="mt-1 text-sm font-semibold text-[var(--navy)]">
                                                {agency.location}
                                            </p>
                                        </div>
                                    </div>
                                    <div className="flex gap-3">
                                        {agency.pathway === 'landbased' ? (
                                            <Building2
                                                size={18}
                                                className="mt-1 shrink-0 text-[var(--teal)]"
                                                aria-hidden="true"
                                            />
                                        ) : (
                                            <Ship
                                                size={18}
                                                className="mt-1 shrink-0 text-[var(--teal)]"
                                                aria-hidden="true"
                                            />
                                        )}
                                        <div>
                                            <p className="font-mono text-[10px] font-bold tracking-[0.1em] text-[var(--slate)] uppercase">
                                                Placement type
                                            </p>
                                            <p className="mt-1 text-sm font-semibold text-[var(--navy)]">
                                                {agency.pathway === 'landbased'
                                                    ? 'Landbased'
                                                    : 'Seabased'}
                                            </p>
                                        </div>
                                    </div>
                                    <div className="flex gap-3">
                                        <BadgeCheck
                                            size={18}
                                            className="mt-1 shrink-0 text-[var(--teal)]"
                                            aria-hidden="true"
                                        />
                                        <div>
                                            <p className="font-mono text-[10px] font-bold tracking-[0.1em] text-[var(--slate)] uppercase">
                                                DMW license
                                            </p>
                                            <p className="mt-1 text-sm font-semibold text-[var(--navy)]">
                                                {agency.license}
                                            </p>
                                        </div>
                                    </div>
                                    <div className="flex gap-3">
                                        <BriefcaseBusiness
                                            size={18}
                                            className="mt-1 shrink-0 text-[var(--teal)]"
                                            aria-hidden="true"
                                        />
                                        <div>
                                            <p className="font-mono text-[10px] font-bold tracking-[0.1em] text-[var(--slate)] uppercase">
                                                Open jobs
                                            </p>
                                            <p className="mt-1 text-sm font-semibold text-[var(--navy)]">
                                                {agency.jobs} verified roles
                                            </p>
                                        </div>
                                    </div>
                                    <div className="flex gap-3">
                                        <UsersRound
                                            size={18}
                                            className="mt-1 shrink-0 text-[var(--teal)]"
                                            aria-hidden="true"
                                        />
                                        <div>
                                            <p className="font-mono text-[10px] font-bold tracking-[0.1em] text-[var(--slate)] uppercase">
                                                Agency size
                                            </p>
                                            <p className="mt-1 text-sm font-semibold text-[var(--navy)]">
                                                {agency.size ?? 'Not listed'}
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div
                                className="rounded-md border border-[var(--line)] bg-white p-6 shadow-sm"
                                data-testid="card-rating-breakdown"
                            >
                                <h2 className="font-serif text-2xl font-bold tracking-[-0.04em] text-[var(--navy)]">
                                    Rating breakdown
                                </h2>
                                <div className="mt-5 flex items-end gap-3">
                                    <span className="font-serif text-5xl leading-none font-bold text-[var(--navy)]">
                                        {ratingDisplay}
                                    </span>
                                    <div className="pb-1">
                                        <StarRating rating={averageRating} />
                                        <p className="mt-1 text-xs text-[var(--slate)]">
                                            {reviewCount} candidate{' '}
                                            {reviewCount === 1
                                                ? 'review'
                                                : 'reviews'}
                                        </p>
                                    </div>
                                </div>
                                <div className="mt-6 space-y-2.5">
                                    {ratingBreakdown.map(
                                        ({ star, percentage }) => (
                                            <div
                                                className="flex items-center gap-2 text-xs text-[var(--slate)]"
                                                key={star}
                                            >
                                                <span className="w-3">
                                                    {star}
                                                </span>
                                                <Star
                                                    size={11}
                                                    fill="currentColor"
                                                    className="text-[var(--amber)]"
                                                    aria-hidden="true"
                                                />
                                                <div className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--teal-light)]">
                                                    <div
                                                        className="h-full rounded-full bg-[var(--teal)]"
                                                        style={{
                                                            width: `${percentage}%`,
                                                        }}
                                                    />
                                                </div>
                                                <span className="w-8 text-right">
                                                    {percentage}%
                                                </span>
                                            </div>
                                        ),
                                    )}
                                </div>
                            </div>

                            <div className="rounded-md border border-[var(--line)] bg-white p-6 shadow-sm">
                                <h2 className="font-serif text-2xl font-bold tracking-[-0.04em] text-[var(--navy)]">
                                    Follow / Contact
                                </h2>
                                <div className="mt-5 space-y-3 text-sm text-[var(--slate)]">
                                    {contact.phone && (
                                        <a
                                            className="flex items-center gap-3 outline-none hover:text-[var(--navy)] focus:ring-2 focus:ring-[var(--teal)]"
                                            href={`tel:${contact.phone.replaceAll(' ', '')}`}
                                        >
                                            <Phone
                                                size={16}
                                                className="text-[var(--teal)]"
                                                aria-hidden="true"
                                            />{' '}
                                            {contact.phone}
                                        </a>
                                    )}
                                    {contact.email && (
                                        <a
                                            className="flex items-center gap-3 outline-none hover:text-[var(--navy)] focus:ring-2 focus:ring-[var(--teal)]"
                                            href={`mailto:${contact.email}`}
                                        >
                                            <Mail
                                                size={16}
                                                className="text-[var(--teal)]"
                                                aria-hidden="true"
                                            />{' '}
                                            <span className="break-all">
                                                {contact.email}
                                            </span>
                                        </a>
                                    )}
                                    {!contact.phone && !contact.email && (
                                        <p>No public contact details yet.</p>
                                    )}
                                </div>
                                <SocialLinks social={agency.social} compact />
                            </div>

                            <div className="flex items-start gap-3 rounded-md border border-[var(--teal)] bg-[var(--teal-light)] p-5 text-xs leading-5 text-[var(--navy)]">
                                <Clock3
                                    size={16}
                                    className="mt-0.5 shrink-0 text-[var(--teal)]"
                                    aria-hidden="true"
                                />
                                <span>
                                    Confirm the offer, fees, and next steps
                                    directly with the agency before sending
                                    documents or making a payment.
                                </span>
                            </div>
                        </aside>
                    </div>
                </div>
            </div>
        </>
    );
}
