import { Head, Link, router, setLayoutProps, usePage } from '@inertiajs/react';
import {
    CalendarClock,
    Check,
    ChevronRight,
    Clock,
    Download,
    FileText,
    Mail,
    MapPin,
    Phone,
    SquareCheck,
    UserRound,
    X,
    type LucideIcon,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import {
    RejectApplicationDialog,
    useApplicationStageTransition,
    useAutoReviewOnOpen,
} from '@/components/dashboard/application-actions';
import { InterviewStatusBadge } from '@/components/dashboard/badges';
import {
    InterviewOutcomeDialog,
    useInterviewStatusUpdate,
} from '@/components/dashboard/interview-actions';
import { InterviewScheduleDialog } from '@/components/dashboard/interview-schedule-dialog';
import { RecordNav } from '@/components/dashboard/record-nav';
import { DashboardPage } from '@/components/dashboard/page';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { applications } from '@/routes/dashboard';
import { applications as systemApplications } from '@/routes/dashboard/system';
import { show as applicantShow } from '@/routes/dashboard/applicants';
import { show as applicationPage } from '@/routes/dashboard/applications';
import { show as jobPage } from '@/routes/dashboard/jobs';
import type { Auth } from '@/types/auth';
import {
    APPLICATION_STAGE_LABELS,
    type ApplicationStageValue,
    type DashboardApplicationDetail,
} from '@/types/dashboard-application';
import {
    INTERVIEW_MODE_LABELS,
    INTERVIEW_REPLY_LABELS,
    formatInterviewTime,
    type DashboardInterview,
} from '@/types/dashboard-interview';
import {
    PageHeader,
    PageHeaderMeta,
    PageHeaderTile,
} from '@/components/dashboard/page-header';
import { DashboardEmptyState } from '@/components/dashboard/empty-state';

const AVAILABILITY_LABELS: Record<
    NonNullable<DashboardApplicationDetail['availability']>,
    string
> = {
    immediately: 'Immediately',
    within_2_weeks: 'Within 2 weeks',
    within_1_month: 'Within 1 month',
    more_than_1_month: 'More than 1 month',
};
const DOCUMENT_LABELS = {
    resume: 'Resume',
    certificate: 'Certificate',
    passport: 'Passport',
    other: 'Other document',
};
const PIPELINE_STAGES: ApplicationStageValue[] = [
    'pending',
    'reviewed',
    'shortlisted',
    'for_interview',
    'endorsed',
];
const dateFormat = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
});
const mutedText = 'text-xs leading-relaxed text-[#5D7180]';
const bodyText = 'text-sm leading-relaxed whitespace-pre-line text-[#17334B]';
const textLink = 'underline! underline-offset-4';
const ANSWER_TYPE_LABELS: Record<string, string> = {
    yesno: 'Yes / no',
    short: 'Short answer',
    selection: 'Selection',
    number: 'Number',
    paragraph: 'Paragraph',
};
/** [background, text, dot] for the header stage pill. */
const STAGE_PILL: Record<ApplicationStageValue, [string, string, string]> = {
    pending: ['#FDF5E3', '#A86A0C', '#E5A32B'],
    reviewed: ['#D9EEEB', '#1F6F66', '#1F6F66'],
    shortlisted: ['#EEF1F3', '#3E5466', '#9AA8B3'],
    for_interview: ['#E6EBF0', '#183B56', '#183B56'],
    endorsed: ['#2B8580', '#FFFFFF', '#FFFFFF'],
    not_selected: ['#FCEDEC', '#C4373C', '#C4373C'],
    withdrawn: ['#EEF1F3', '#3E5466', '#9AA8B3'],
};
const STAGE_INK: Record<ApplicationStageValue, string> = {
    pending: '#8A5308',
    reviewed: '#1F6F66',
    shortlisted: '#3E5466',
    for_interview: '#183B56',
    endorsed: '#1F6F66',
    not_selected: '#C4373C',
    withdrawn: '#3E5466',
};
const shortDate = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
});

function formatDate(value: string | null): string | undefined {
    return value
        ? dateFormat.format(
              new Date(value.includes('T') ? value : `${value}T12:00:00`),
          )
        : undefined;
}

function money(value: number): string {
    return value.toLocaleString('en-US', { maximumFractionDigits: 2 });
}

function Section({
    id,
    title,
    icon: Icon,
    sub,
    aside,
    className,
    children,
}: {
    id?: string;
    title: string;
    icon?: LucideIcon;
    sub?: string;
    aside?: ReactNode;
    className?: string;
    children: ReactNode;
}) {
    return (
        <section
            id={id}
            aria-labelledby={id ? `${id}-title` : undefined}
            className={cn(
                'min-w-0 scroll-mt-20 rounded-[10px] border border-[#DBE3E5] bg-white',
                className,
            )}
        >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DBE3E5] px-5 py-4">
                <div>
                    <h2
                        id={id ? `${id}-title` : undefined}
                        className="flex items-center gap-2 font-serif text-[17px] font-bold text-[#102A43]"
                    >
                        {Icon && (
                            <Icon
                                className="size-[18px] text-[#1F6F66]"
                                strokeWidth={1.8}
                                aria-hidden="true"
                            />
                        )}
                        {title}
                    </h2>
                    {sub && (
                        <span className="text-xs text-[#5D7180]">{sub}</span>
                    )}
                </div>
                {aside}
            </div>
            {children}
        </section>
    );
}

function CountPill({
    children,
    accent = false,
}: {
    children: ReactNode;
    accent?: boolean;
}) {
    return (
        <span
            className={cn(
                'rounded-full border px-2.5 py-0.5 text-xs whitespace-nowrap',
                accent
                    ? 'border-[#9FD3CD] font-semibold text-[#1F6F66]'
                    : 'border-[#DBE3E5] text-[#5D7180]',
            )}
        >
            {children}
        </span>
    );
}

/** When the application entered each stage, from its history (Pending = submitted). */
function stageDates(
    application: DashboardApplicationDetail,
): Partial<Record<ApplicationStageValue, string>> {
    const dates: Partial<Record<ApplicationStageValue, string>> = {
        pending: application.submitted_at,
    };
    application.history.forEach((entry) => {
        if (entry.changed_at && entry.stage !== 'pending') {
            dates[entry.stage] = entry.changed_at;
        }
    });

    return dates;
}

function StageTrack({
    application,
}: {
    application: DashboardApplicationDetail;
}) {
    const closed = isClosedStage(application.stage);
    const reached = reachedStageIndex(application);
    const dates = stageDates(application);
    const ended = application.stage === 'endorsed';

    return (
        <ol
            aria-label="Stage"
            className="grid grid-cols-5 border-t border-[#EEF2F4] px-3 pt-[18px] pb-5 sm:px-6"
        >
            {PIPELINE_STAGES.map((stage, index) => {
                const current = index === reached && !ended;
                const done = index < reached || (ended && index === reached);
                const failed = closed && index === reached;
                const date = dates[stage];
                const label = failed
                    ? APPLICATION_STAGE_LABELS[application.stage]
                    : APPLICATION_STAGE_LABELS[stage];
                const state = (
                    <span className="sr-only">
                        {current || failed
                            ? ' (current stage)'
                            : done
                              ? ' (completed)'
                              : ' (not reached)'}
                    </span>
                );

                return (
                    <li
                        key={stage}
                        aria-current={current ? 'step' : undefined}
                        className="relative flex flex-col items-center gap-1.5 text-center"
                    >
                        {index < PIPELINE_STAGES.length - 1 && (
                            <span
                                aria-hidden="true"
                                className={cn(
                                    'absolute top-[15px] right-[-50%] left-1/2 h-[3px]',
                                    index < reached && !failed
                                        ? 'bg-[#379F9A]'
                                        : 'bg-[#DBE3E5]',
                                )}
                            />
                        )}
                        {failed ? (
                            <span className="relative flex size-8 items-center justify-center rounded-full bg-[#C4373C] text-white shadow-[0_0_0_4px_#FCEDEC]">
                                <X
                                    className="size-4"
                                    strokeWidth={2.5}
                                    aria-hidden="true"
                                />
                            </span>
                        ) : done ? (
                            <span className="relative flex size-8 items-center justify-center rounded-full bg-[#379F9A] text-white">
                                <Check
                                    className="size-4"
                                    strokeWidth={2.5}
                                    aria-hidden="true"
                                />
                            </span>
                        ) : current ? (
                            <span className="relative flex size-8 items-center justify-center rounded-full bg-[#183B56] text-[13px] font-bold text-white shadow-[0_0_0_4px_#D9EEEB]">
                                {index + 1}
                            </span>
                        ) : (
                            <span className="relative flex size-8 items-center justify-center rounded-full border-2 border-[#C9D3D8] bg-white text-[13px] font-bold text-[#5D7180]">
                                {index + 1}
                            </span>
                        )}
                        {done || current ? (
                            <b
                                className={cn(
                                    'text-xs [overflow-wrap:normal] sm:text-[13px]',
                                    failed
                                        ? 'text-[#C4373C]'
                                        : current
                                          ? 'text-[#102A43]'
                                          : 'text-[#17334B]',
                                )}
                            >
                                {label}
                                {state}
                            </b>
                        ) : (
                            <span className="text-xs [overflow-wrap:normal] text-[#3E5466] sm:text-[13px]">
                                {label}
                                {state}
                            </span>
                        )}
                        {current && date ? (
                            <span
                                className={cn(
                                    'text-xs font-semibold',
                                    failed
                                        ? 'text-[#C4373C]'
                                        : 'text-[#1F6F66]',
                                )}
                            >
                                {failed ? 'Closed' : 'Now'} · since{' '}
                                {shortDate.format(
                                    new Date(
                                        failed
                                            ? (dates[application.stage] ?? date)
                                            : date,
                                    ),
                                )}
                            </span>
                        ) : (
                            done &&
                            date && (
                                <span className="text-xs text-[#5D7180]">
                                    {shortDate.format(new Date(date))}
                                </span>
                            )
                        )}
                    </li>
                );
            })}
        </ol>
    );
}

function FileRow({
    document,
    submittedResume = false,
    last = false,
}: {
    document: DashboardApplicationDetail['documents'][number];
    submittedResume?: boolean;
    last?: boolean;
}) {
    const extension = (document.name.split('.').pop() ?? 'file').toUpperCase();

    return (
        <div
            className={cn(
                'flex items-center gap-3.5 px-5 py-3',
                !last && 'border-b border-[#EEF2F4]',
                submittedResume && 'bg-[#EEF7F6]',
            )}
        >
            <span
                aria-hidden="true"
                className={cn(
                    'flex h-[52px] w-11 shrink-0 flex-col items-center justify-center gap-0.5 rounded-md border bg-white text-[10px] font-extrabold',
                    submittedResume ? 'border-[#9FD3CD]' : 'border-[#DBE3E5]',
                    extension === 'PDF' ? 'text-[#B02E33]' : 'text-[#2F64C8]',
                )}
            >
                <FileText className="size-4 text-[#3E5466]" strokeWidth={1.8} />
                {extension}
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="flex flex-wrap items-center gap-2">
                    <b className="text-[15px] break-all text-[#102A43]">
                        {document.name}
                    </b>
                    {submittedResume && (
                        <span className="rounded-full bg-[#379F9A] px-2 py-px text-[10px] font-bold tracking-[0.06em] text-white uppercase">
                            Submitted resume
                        </span>
                    )}
                </span>
                <span className="text-xs text-[#5D7180]">
                    {DOCUMENT_LABELS[document.document_type]} · {document.size}
                    {document.uploaded_at
                        ? ` · Uploaded ${formatDate(document.uploaded_at)}`
                        : ''}
                </span>
            </span>
            {document.url ? (
                <>
                    <a
                        href={document.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Preview ${document.name}`}
                        data-testid={
                            submittedResume
                                ? 'button-preview-resume'
                                : undefined
                        }
                        className={cn(
                            'inline-flex h-10 items-center rounded-md border bg-white px-3.5 font-semibold text-[#102A43]!',
                            submittedResume
                                ? 'border-[#9FD3CD]'
                                : 'border-[#DBE3E5]',
                        )}
                    >
                        Preview
                    </a>
                    <a
                        href={document.url}
                        download={document.name}
                        aria-label={`Download ${document.name}`}
                        data-testid={
                            submittedResume
                                ? 'button-download-resume'
                                : undefined
                        }
                        className="inline-flex size-10 items-center justify-center rounded-md border border-[#DBE3E5] bg-white text-[#183B56]! hover:border-[#379F9A] hover:text-[#1F6F66]!"
                    >
                        <Download
                            className="size-4"
                            strokeWidth={2}
                            aria-hidden="true"
                        />
                    </a>
                </>
            ) : (
                <span className={mutedText}>File unavailable</span>
            )}
        </div>
    );
}

/**
 * Mirrors the server rule (UX hint only): a pending application is
 * auto-reviewed by the job post's poster, or by an admin of the same agency
 * when the poster is not an admin.
 */
function canAutoReview(
    application: DashboardApplicationDetail,
    auth: Auth,
): boolean {
    const { job } = application;

    return (
        application.stage === 'pending' &&
        (auth.user.id === job.posted_by_user_id ||
            (auth.roles.includes('admin') &&
                !job.poster_is_admin &&
                auth.user.agency_id != null &&
                auth.user.agency_id === job.agency_id))
    );
}

/** Not Selected and Withdrawn end an application without finishing the pipeline. */
function isClosedStage(stage: ApplicationStageValue): boolean {
    return stage === 'not_selected' || stage === 'withdrawn';
}

/**
 * Index of the last pipeline stage the application reached. Closed
 * applications resolve to the stage they were closed from.
 */
function reachedStageIndex(application: DashboardApplicationDetail): number {
    if (!isClosedStage(application.stage)) {
        return PIPELINE_STAGES.indexOf(application.stage);
    }
    const closing = [...application.history]
        .reverse()
        .find((entry) => entry.stage === application.stage);

    return Math.max(
        0,
        closing?.from_stage ? PIPELINE_STAGES.indexOf(closing.from_stage) : 0,
    );
}

function InterviewFact({
    label,
    children,
}: {
    label: string;
    children: ReactNode;
}) {
    return (
        <div className="flex min-w-0 flex-col gap-0.5">
            <dt className={mutedText}>{label}</dt>
            <dd className="text-sm text-[var(--navy)]">{children}</dd>
        </div>
    );
}

function InterviewCard({
    interview,
    applicantName,
    current,
}: {
    interview: DashboardInterview;
    applicantName: string;
    current: boolean;
}) {
    const { processing, reasonError, mark } = useInterviewStatusUpdate(
        ['application'],
        interview.id,
    );
    const [confirm, setConfirm] = useState<'cancelled' | 'not_attended' | null>(
        null,
    );
    const contact = [interview.contact_person_name, interview.contact_phone]
        .filter(Boolean)
        .join(' · ');

    return (
        <article
            className={
                current
                    ? 'flex flex-col gap-4 rounded-lg border border-[var(--line)] bg-[var(--surface-soft)]/60 p-4'
                    : 'flex flex-col gap-3 rounded-lg border border-dashed border-[var(--line)] p-4'
            }
            data-testid={`interview-${interview.id}`}
        >
            <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold text-[var(--navy-deep)]">
                    {formatInterviewTime(interview)}
                    {interview.duration_minutes
                        ? ` · ${interview.duration_minutes} min`
                        : ''}
                </p>
                <InterviewStatusBadge status={interview.status} />
            </div>
            <dl className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
                <InterviewFact label="Interview type">
                    {INTERVIEW_MODE_LABELS[interview.mode]}
                </InterviewFact>
                {interview.location && (
                    <InterviewFact label="Location">
                        {interview.location}
                    </InterviewFact>
                )}
                {interview.meeting_link && (
                    <InterviewFact label="Meeting link">
                        <a
                            href={interview.meeting_link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={`break-all ${textLink}`}
                        >
                            {interview.meeting_link}
                        </a>
                    </InterviewFact>
                )}
                {interview.interviewer_name && (
                    <InterviewFact label="Interviewer">
                        {interview.interviewer_name}
                    </InterviewFact>
                )}
                {contact && (
                    <InterviewFact label="Contact">{contact}</InterviewFact>
                )}
            </dl>
            {interview.notes && (
                <div className="flex flex-col gap-0.5">
                    <p className={mutedText}>Notes to the applicant</p>
                    <p className={bodyText}>{interview.notes}</p>
                </div>
            )}
            {interview.applicant_reply && (
                <div className="flex flex-col gap-0.5">
                    <p className={mutedText}>
                        {INTERVIEW_REPLY_LABELS[interview.applicant_reply]}
                    </p>
                    {interview.applicant_reply_note && (
                        <p className={bodyText}>
                            {interview.applicant_reply_note}
                        </p>
                    )}
                </div>
            )}
            {interview.cancellation_reason && (
                <div className="flex flex-col gap-0.5">
                    <p className={mutedText}>Cancellation reason</p>
                    <p className={bodyText}>{interview.cancellation_reason}</p>
                </div>
            )}
            {interview.can_update && (
                <div className="flex flex-wrap gap-2">
                    <Button
                        size="sm"
                        onClick={() => mark('attended')}
                        loading={processing}
                        data-testid={`button-interview-attended-${interview.id}`}
                    >
                        <Check aria-hidden="true" /> Attended
                    </Button>
                    <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => setConfirm('not_attended')}
                        disabled={processing}
                        data-testid={`button-interview-not-attended-${interview.id}`}
                    >
                        Not attended
                    </Button>
                    <Button
                        size="sm"
                        variant="secondary"
                        className="text-destructive hover:border-destructive"
                        onClick={() => setConfirm('cancelled')}
                        disabled={processing}
                        data-testid={`button-interview-cancel-${interview.id}`}
                    >
                        <X aria-hidden="true" /> Cancel interview
                    </Button>
                    <InterviewOutcomeDialog
                        outcome={confirm}
                        interviewId={interview.id}
                        applicantName={applicantName}
                        busy={processing}
                        onOpenChange={(open) => !open && setConfirm(null)}
                        reasonError={reasonError}
                        onConfirm={(reason) =>
                            confirm &&
                            mark(confirm, () => setConfirm(null), reason)
                        }
                    />
                </div>
            )}
        </article>
    );
}

export default function DashboardApplicationShow({
    application,
    neighbours,
}: {
    application?: DashboardApplicationDetail;
    neighbours?: { previous: number | null; next: number | null };
}) {
    const { processing, proceed, reject } = useApplicationStageTransition(
        ['application'],
        application?.id ?? 0,
    );
    const [rejectOpen, setRejectOpen] = useState(false);
    const [scheduleOpen, setScheduleOpen] = useState(false);
    const [note, setNote] = useState('');
    const { auth } = usePage().props;
    // A superadmin came from the console's list, not the Agency one.
    const listRoute = auth.permissions.includes('view system overview')
        ? systemApplications()
        : applications();
    useAutoReviewOnOpen(
        application?.id ?? 0,
        application !== undefined && canAutoReview(application, auth),
    );

    setLayoutProps({
        breadcrumbs: [
            { title: 'Applications', href: listRoute },
            {
                title: application?.applicant.name ?? 'Application not found',
                href: '#',
            },
        ],
    });

    if (!application) {
        return (
            <>
                <Head title="Application not found" />
                <DashboardPage className="pt-5">
                    <PageHeader title="Application not found" />
                    <Card>
                        <DashboardEmptyState
                            icon={UserRound}
                            title="This application no longer exists"
                            message="It may have been withdrawn or removed from the workspace."
                            onReset={() => router.get(listRoute.url)}
                            resetLabel="Back to applications"
                        />
                    </Card>
                </DashboardPage>
            </>
        );
    }

    const { applicant, job } = application;
    const firstName = applicant.name.split(' ')[0];
    const answered = application.questions.filter((question) =>
        question.answer?.trim(),
    ).length;
    const requiredUnanswered = application.questions.filter(
        (question) => question.required && !question.answer?.trim(),
    ).length;
    const daysInPipeline = Math.max(
        0,
        Math.floor(
            (Date.now() - new Date(application.submitted_at).getTime()) /
                86_400_000,
        ),
    );
    const nextStage = application.next_stage
        ? APPLICATION_STAGE_LABELS[application.next_stage]
        : null;
    const resume = application.documents.find(
        (document) => document.id === application.resume_document_id,
    );
    const files = [
        ...(resume ? [{ document: resume, submittedResume: true }] : []),
        ...application.documents
            .filter((document) => document !== resume)
            .map((document) => ({ document, submittedResume: false })),
    ];
    const interviews = application.interviews;
    const currentInterview =
        interviews.find((interview) => interview.status === 'scheduled') ??
        null;
    const pastInterviews = interviews.filter(
        (interview) => interview !== currentInterview,
    );
    // Booking is the only way into For Interview, and the way to rebook once there.
    const needsInterview = application.next_stage === 'for_interview';
    const canBookFromSection =
        application.can_schedule_interview &&
        application.stage === 'for_interview';
    const advance = () =>
        needsInterview ? setScheduleOpen(true) : proceed(note);

    const expected =
        application.expected_monthly_salary !== null
            ? Number(application.expected_monthly_salary)
            : null;
    const min = job.salary_min != null ? Number(job.salary_min) : null;
    const max = job.salary_max != null ? Number(job.salary_max) : null;
    const salaryFit =
        expected === null || min === null || max === null
            ? null
            : expected < min
              ? 'below'
              : expected > max
                ? 'above'
                : 'within';
    const markerPercent =
        expected !== null && min !== null && max !== null && max > min
            ? Math.min(100, Math.max(0, ((expected - min) / (max - min)) * 100))
            : 50;
    const checks = [
        {
            ok: requiredUnanswered === 0,
            label:
                requiredUnanswered === 0
                    ? 'Required questions answered'
                    : `${requiredUnanswered} required question${requiredUnanswered === 1 ? '' : 's'} unanswered`,
        },
        ...(salaryFit
            ? [
                  {
                      ok: salaryFit === 'within',
                      label: `Salary ${salaryFit === 'within' ? 'inside' : salaryFit} the job’s range`,
                  },
              ]
            : []),
        ...(application.availability
            ? [
                  {
                      ok: application.availability === 'immediately',
                      label: `Can start ${AVAILABILITY_LABELS[application.availability].toLowerCase()}`,
                  },
              ]
            : []),
    ];
    const [pillBg, pillInk, pillDot] = STAGE_PILL[application.stage];
    const history = [...application.history].reverse();
    const canViewJob = auth.permissions.includes('view jobs');
    const label =
        'text-[11px] font-semibold tracking-[0.08em] text-[#5D7180] uppercase';
    const bigValue = 'font-serif text-xl font-extrabold text-[#102A43]';

    return (
        <>
            <Head title={`${applicant.name} · Application`} />
            <DashboardPage className="gap-5 pt-5 wrap-anywhere text-[#17334B]">
                <RecordNav
                    backHref={listRoute}
                    backLabel="Back to applications"
                    backTestId="button-back-to-applications"
                    label={`Application #${application.id}`}
                    previous={
                        neighbours?.previous
                            ? applicationPage(neighbours.previous)
                            : null
                    }
                    next={
                        neighbours?.next
                            ? applicationPage(neighbours.next)
                            : null
                    }
                    previousLabel="Previous application"
                    nextLabel="Next application"
                />

                <section
                    aria-label="Candidate overview"
                    className="overflow-hidden rounded-[10px] border border-[#DBE3E5] bg-white"
                >
                    <PageHeader
                        className="p-6"
                        leading={
                            <PageHeaderTile round>
                                {applicant.initials}
                            </PageHeaderTile>
                        }
                        title={applicant.name}
                        badges={
                            <>
                                <span
                                    className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-[3px] text-xs font-bold"
                                    style={{
                                        background: pillBg,
                                        color: pillInk,
                                    }}
                                >
                                    <span
                                        className="size-[7px] rounded-full"
                                        style={{ background: pillDot }}
                                    />
                                    {
                                        APPLICATION_STAGE_LABELS[
                                            application.stage
                                        ]
                                    }
                                </span>
                                {applicant.pathway && (
                                    <span className="rounded-full bg-[#F4F1E8] px-2.5 py-[3px] text-xs font-bold text-[#3E5466]">
                                        {applicant.pathway === 'landbased'
                                            ? 'Landbased'
                                            : 'Seabased'}
                                    </span>
                                )}
                            </>
                        }
                        subtitle={applicant.headline}
                        meta={
                            <>
                                <PageHeaderMeta
                                    icon={Mail}
                                    href={`mailto:${applicant.email}`}
                                >
                                    {applicant.email}
                                </PageHeaderMeta>
                                {applicant.phone && (
                                    <PageHeaderMeta
                                        icon={Phone}
                                        href={`tel:${applicant.phone.replaceAll(' ', '')}`}
                                    >
                                        {applicant.phone}
                                    </PageHeaderMeta>
                                )}
                                {applicant.location && (
                                    <PageHeaderMeta icon={MapPin}>
                                        {applicant.location}
                                    </PageHeaderMeta>
                                )}
                            </>
                        }
                        actions={
                            <>
                                {applicant.profile_visible ? (
                                    <Button asChild variant="outline" size="lg">
                                        <Link
                                            href={applicantShow(applicant.id)}
                                            data-testid={`button-view-profile-${application.id}`}
                                        >
                                            <UserRound
                                                className="size-4"
                                                strokeWidth={2}
                                                aria-hidden="true"
                                            />
                                            View profile
                                        </Link>
                                    </Button>
                                ) : (
                                    <span title="This applicant keeps their profile private">
                                        <Button
                                            variant="outline"
                                            size="lg"
                                            type="button"
                                            disabled
                                            aria-label="View profile: this applicant keeps their profile private"
                                            data-testid={`button-view-profile-${application.id}`}
                                        >
                                            <UserRound
                                                className="size-4"
                                                strokeWidth={2}
                                                aria-hidden="true"
                                            />
                                            View profile
                                        </Button>
                                    </span>
                                )}
                                {(application.can_reject ||
                                    application.can_proceed) && (
                                    <>
                                        {' '}
                                        {application.can_reject && (
                                            <Button
                                                variant="secondary"
                                                size="lg"
                                                className="border-[#E9B8BA] text-[#B02E33] hover:border-[#B02E33]"
                                                type="button"
                                                onClick={() =>
                                                    setRejectOpen(true)
                                                }
                                                disabled={processing}
                                                data-testid={`button-reject-application-${application.id}`}
                                            >
                                                Not selected
                                            </Button>
                                        )}
                                        {application.can_proceed &&
                                            nextStage && (
                                                <Button
                                                    variant="primary"
                                                    size="lg"
                                                    type="button"
                                                    onClick={advance}
                                                    disabled={processing}
                                                    data-testid={`button-proceed-application-${application.id}`}
                                                >
                                                    Move to {nextStage}
                                                    <ChevronRight
                                                        className="size-4"
                                                        strokeWidth={2.2}
                                                        aria-hidden="true"
                                                    />
                                                </Button>
                                            )}
                                    </>
                                )}
                            </>
                        }
                    />

                    <StageTrack application={application} />

                    <div className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] border-t border-[#DBE3E5] bg-[#FAFBFB]">
                        <div className="flex flex-col gap-2 border-r border-[#EEF2F4] px-6 py-4">
                            <span className={label}>Expected salary</span>
                            <b className={bigValue}>
                                {expected !== null ? (
                                    <>
                                        {[job.salary_currency, money(expected)]
                                            .filter(Boolean)
                                            .join(' ')}{' '}
                                        <span className="text-[13px] font-semibold text-[#5D7180]">
                                            / month
                                        </span>
                                    </>
                                ) : (
                                    'Not specified'
                                )}
                            </b>
                            {salaryFit && min !== null && max !== null ? (
                                <>
                                    <div
                                        role="img"
                                        aria-label={`Expected salary is ${salaryFit === 'within' ? 'inside' : salaryFit} the job’s ${money(min)} to ${money(max)} range`}
                                        className="relative h-2 rounded bg-[#D9EEEB]"
                                    >
                                        <span
                                            className="absolute top-1/2 -mt-[7px] -ml-[7px] size-3.5 rounded-full bg-[#1F6F66] shadow-[0_0_0_2px_#FFFFFF]"
                                            style={{
                                                left: `${markerPercent}%`,
                                            }}
                                        />
                                    </div>
                                    <span className="flex justify-between text-xs text-[#5D7180]">
                                        <span>{money(min)}</span>
                                        <span
                                            className={cn(
                                                'font-semibold',
                                                salaryFit === 'within'
                                                    ? 'text-[#1F7A4D]'
                                                    : 'text-[#A86A0C]',
                                            )}
                                        >
                                            {salaryFit === 'within'
                                                ? 'Within the offer'
                                                : salaryFit === 'above'
                                                  ? 'Above the offer'
                                                  : 'Below the offer'}
                                        </span>
                                        <span>{money(max)}</span>
                                    </span>
                                </>
                            ) : (
                                <span className="text-[13px] text-[#5D7180]">
                                    Job offer: {job.salary}
                                </span>
                            )}
                        </div>
                        <div className="flex flex-col gap-1.5 border-r border-[#EEF2F4] px-6 py-4">
                            <span className={label}>Can start</span>
                            <b className={bigValue}>
                                {application.availability
                                    ? AVAILABILITY_LABELS[
                                          application.availability
                                      ]
                                    : 'Not specified'}
                            </b>
                        </div>
                        <div className="flex flex-col gap-1.5 px-6 py-4">
                            <span className={label}>Applied</span>
                            <b className={bigValue}>
                                {formatDate(application.submitted_at)}
                            </b>
                            <span className="inline-flex items-center gap-1.5 self-start rounded-[5px] bg-[#FDF1DE] px-2 py-0.5 text-xs font-bold text-[#8A5308]">
                                <Clock
                                    className="size-3.5"
                                    strokeWidth={2}
                                    aria-hidden="true"
                                />
                                {daysInPipeline} day
                                {daysInPipeline === 1 ? '' : 's'} in the
                                pipeline
                            </span>
                        </div>
                    </div>
                </section>

                <div className="flex flex-wrap items-start gap-5">
                    <div className="flex min-w-0 flex-[2_1_560px] flex-col gap-5">
                        {interviews.length > 0 && (
                            <Section
                                id="application-interview"
                                title="Interview schedule"
                                icon={CalendarClock}
                                sub={
                                    pastInterviews.length > 0
                                        ? 'The current slot first, then earlier ones.'
                                        : undefined
                                }
                                aside={
                                    canBookFromSection && (
                                        <Button
                                            size="sm"
                                            variant="secondary"
                                            onClick={() =>
                                                setScheduleOpen(true)
                                            }
                                            data-testid={`button-reschedule-interview-${application.id}`}
                                        >
                                            <CalendarClock aria-hidden="true" />
                                            {currentInterview
                                                ? 'Reschedule'
                                                : 'Schedule new interview'}
                                        </Button>
                                    )
                                }
                            >
                                <div className="flex flex-col gap-4 p-5">
                                    {currentInterview && (
                                        <InterviewCard
                                            interview={currentInterview}
                                            applicantName={applicant.name}
                                            current
                                        />
                                    )}
                                    {pastInterviews.map((interview) => (
                                        <InterviewCard
                                            key={interview.id}
                                            interview={interview}
                                            applicantName={applicant.name}
                                            current={false}
                                        />
                                    ))}
                                </div>
                            </Section>
                        )}

                        <Section
                            id="application-documents"
                            title="Resume and documents"
                            icon={FileText}
                            sub={`Files attached when ${firstName} applied`}
                            aside={
                                <CountPill>
                                    {files.length}{' '}
                                    {files.length === 1 ? 'file' : 'files'}
                                </CountPill>
                            }
                            className="overflow-hidden"
                        >
                            {!resume && (
                                <p className="border-b border-[#EEF2F4] px-5 py-3 text-sm text-[#5D7180]">
                                    {application.resume_document_id !== null
                                        ? 'The submitted resume is unavailable.'
                                        : 'No resume was selected for this application.'}
                                </p>
                            )}
                            {files.map((file, index) => (
                                <FileRow
                                    key={file.document.id}
                                    document={file.document}
                                    submittedResume={file.submittedResume}
                                    last={index === files.length - 1}
                                />
                            ))}
                        </Section>

                        <Section
                            id="application-screening"
                            title="Screening answers"
                            icon={SquareCheck}
                            sub="Answers to this job’s questions"
                            aside={
                                application.questions.length > 0 && (
                                    <span className="flex items-center gap-2.5">
                                        <span
                                            aria-hidden="true"
                                            className="h-1.5 w-20 overflow-hidden rounded-[3px] bg-[#E3E9EC]"
                                        >
                                            <span
                                                className="block h-full bg-[#379F9A]"
                                                style={{
                                                    width: `${(answered / application.questions.length) * 100}%`,
                                                }}
                                            />
                                        </span>
                                        <CountPill accent>
                                            {answered} of{' '}
                                            {application.questions.length}{' '}
                                            answered
                                        </CountPill>
                                    </span>
                                )
                            }
                        >
                            {application.questions.length ? (
                                <ol>
                                    {application.questions.map(
                                        (question, index) => (
                                            <AnswerRow
                                                key={question.id}
                                                number={index + 1}
                                                question={question}
                                            />
                                        ),
                                    )}
                                </ol>
                            ) : (
                                <p className="px-5 py-4 text-sm text-[#5D7180]">
                                    This job post has no screening questions.
                                </p>
                            )}
                        </Section>

                        <Section
                            id="application-letter"
                            title="Cover letter"
                            icon={Mail}
                        >
                            <p
                                className={cn(
                                    'px-6 py-5 text-[15px] leading-[1.7] whitespace-pre-line',
                                    application.cover_letter?.trim()
                                        ? 'text-[#17334B]'
                                        : 'text-[#5D7180]',
                                )}
                            >
                                {application.cover_letter?.trim() ||
                                    'No cover letter was provided.'}
                            </p>
                        </Section>
                    </div>

                    <aside
                        aria-label="Next step, job and history"
                        className="flex min-w-0 flex-[1_1_320px] flex-col gap-5"
                    >
                        {application.can_proceed && nextStage && (
                            <section className="overflow-hidden rounded-[10px] border border-[#9FD3CD] bg-white">
                                <div className="border-b border-[#D2EAE7] bg-[#EEF7F6] px-5 py-4">
                                    <span
                                        className={cn(label, 'text-[#1F6F66]')}
                                    >
                                        Next step
                                    </span>
                                    <b className="mt-0.5 block font-serif text-[17px] text-[#102A43]">
                                        Move to {nextStage}?
                                    </b>
                                </div>
                                <div className="flex flex-col gap-3 px-5 pt-4 pb-[18px]">
                                    <ul className="flex flex-col gap-1.5 text-sm text-[#17334B]">
                                        {checks.map((item) => (
                                            <li
                                                key={item.label}
                                                className="flex gap-2"
                                            >
                                                <span
                                                    aria-hidden="true"
                                                    className={cn(
                                                        'font-bold',
                                                        item.ok
                                                            ? 'text-[#1F7A4D]'
                                                            : 'text-[#A86A0C]',
                                                    )}
                                                >
                                                    {item.ok ? '✓' : '!'}
                                                </span>
                                                {item.label}
                                            </li>
                                        ))}
                                    </ul>
                                    {!needsInterview && (
                                        <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-[#17334B]">
                                            <span>
                                                Note for the stage history
                                                <span className="block font-normal text-[#5D7180]">
                                                    Optional
                                                </span>
                                            </span>
                                            <textarea
                                                value={note}
                                                onChange={(event) =>
                                                    setNote(event.target.value)
                                                }
                                                maxLength={500}
                                                placeholder="e.g. Strong experience, credential to verify at interview."
                                                className="min-h-[76px] w-full resize-y rounded-md border border-[#C9D3D8] px-3 py-2.5 text-sm font-normal text-[#17334B]"
                                            />
                                        </label>
                                    )}
                                    <Button
                                        variant="primary"
                                        size="lg"
                                        type="button"
                                        onClick={advance}
                                        disabled={processing}
                                    >
                                        {needsInterview
                                            ? 'Book interview'
                                            : `Move to ${nextStage}`}
                                        <ChevronRight
                                            className="size-4"
                                            strokeWidth={2.2}
                                            aria-hidden="true"
                                        />
                                    </Button>
                                </div>
                            </section>
                        )}

                        <Section
                            id="application-job"
                            title="Job applied for"
                            aside={
                                canViewJob && (
                                    <Link
                                        href={jobPage(job.id)}
                                        className="inline-flex items-center gap-1 text-sm font-semibold text-[#1F6F66]! hover:text-[#102A43]!"
                                    >
                                        View job
                                        <ChevronRight
                                            className="size-4"
                                            strokeWidth={2}
                                            aria-hidden="true"
                                        />
                                    </Link>
                                )
                            }
                        >
                            <div className="flex flex-col gap-3 px-5 pt-4 pb-[18px]">
                                <b className="text-base leading-[1.4] text-[#102A43]">
                                    {job.title.split(' — ')[0]}
                                </b>
                                <dl className="grid grid-cols-[90px_1fr] gap-x-3 gap-y-2 text-sm [&_dt]:text-[#5D7180]">
                                    {[
                                        ['Employer', job.employer],
                                        ['Location', job.location],
                                        [
                                            'Salary',
                                            min !== null || max !== null
                                                ? `${job.salary} / month`
                                                : job.salary,
                                        ],
                                        [
                                            'Pathway',
                                            job.pathway &&
                                                (job.pathway === 'landbased'
                                                    ? 'Landbased'
                                                    : 'Seabased'),
                                        ],
                                        [
                                            'Closes',
                                            formatDate(job.closing_date),
                                        ],
                                    ]
                                        .filter(([, value]) => value)
                                        .map(([term, value]) => (
                                            <div
                                                key={term}
                                                className="contents"
                                            >
                                                <dt>{term}</dt>
                                                <dd>{value}</dd>
                                            </div>
                                        ))}
                                </dl>
                            </div>
                        </Section>

                        <Section
                            id="application-history"
                            title="Stage history"
                            sub="Newest first"
                        >
                            {history.length ? (
                                <ol className="flex flex-col px-5 pt-[18px] pb-5">
                                    {history.map((entry, index) => (
                                        <HistoryRow
                                            key={entry.id}
                                            entry={entry}
                                            newest={index === 0}
                                            last={index === history.length - 1}
                                            firstName={firstName}
                                        />
                                    ))}
                                </ol>
                            ) : (
                                <p className="px-5 py-4 text-sm text-[#5D7180]">
                                    No stage changes recorded yet.
                                </p>
                            )}
                        </Section>
                    </aside>
                </div>
            </DashboardPage>
            {(needsInterview || canBookFromSection) && (
                <InterviewScheduleDialog
                    open={scheduleOpen}
                    onOpenChange={setScheduleOpen}
                    applicationId={application.id}
                    applicantName={applicant.name}
                    subtitle={[application.job.title, application.job.location]
                        .filter(Boolean)
                        .join(' · ')}
                    previous={
                        application.stage === 'for_interview'
                            ? (currentInterview ?? interviews[0] ?? null)
                            : null
                    }
                    only={['application']}
                />
            )}
            <RejectApplicationDialog
                applicationId={application.id}
                applicantName={applicant.name}
                open={rejectOpen}
                busy={processing}
                onOpenChange={setRejectOpen}
                onConfirm={(reason) => {
                    reject(reason);
                    setRejectOpen(false);
                }}
            />
        </>
    );
}

function AnswerRow({
    number,
    question,
}: {
    number: number;
    question: DashboardApplicationDetail['questions'][number];
}) {
    const answer = question.answer?.trim();
    const yes = answer?.toLowerCase() === 'yes';

    return (
        <li className="grid grid-cols-[28px_1fr] gap-3 border-b border-[#EEF2F4] px-5 py-4 last:border-b-0">
            <span
                aria-hidden="true"
                className="flex size-7 items-center justify-center rounded-full bg-[#EEF1F3] text-xs font-bold text-[#3E5466]"
            >
                {number}
            </span>
            <div className="flex min-w-0 flex-col gap-1.5">
                <span className="flex flex-wrap justify-between gap-2">
                    <b className="text-[#102A43]">{question.label}</b>
                    <span className="text-xs text-[#5D7180]">
                        {ANSWER_TYPE_LABELS[question.type] ?? question.type}
                        {question.required ? ' · Required' : ' · Optional'}
                    </span>
                </span>
                {!answer ? (
                    <p className="text-sm text-[#5D7180] italic">
                        No answer provided
                    </p>
                ) : question.type === 'yesno' ? (
                    <span
                        className={cn(
                            'inline-flex items-center gap-1.5 self-start rounded-full px-3 py-[3px] text-xs font-bold',
                            yes
                                ? 'bg-[#E2F3EA] text-[#1F7A4D]'
                                : 'bg-[#EEF1F3] text-[#3E5466]',
                        )}
                    >
                        {yes ? (
                            <Check
                                className="size-3.5"
                                strokeWidth={2.5}
                                aria-hidden="true"
                            />
                        ) : (
                            <X
                                className="size-3.5"
                                strokeWidth={2.5}
                                aria-hidden="true"
                            />
                        )}
                        {answer}
                    </span>
                ) : question.type === 'paragraph' ? (
                    <p className="rounded-r-md border-l-[3px] border-[#9FD3CD] bg-[#F7FAFA] px-4 py-3 text-[15px] leading-[1.6] whitespace-pre-line text-[#17334B]">
                        {answer}
                    </p>
                ) : (
                    <p className="text-[15px] text-[#17334B]">{answer}</p>
                )}
            </div>
        </li>
    );
}

function HistoryRow({
    entry,
    newest,
    last,
    firstName,
}: {
    entry: DashboardApplicationDetail['history'][number];
    newest: boolean;
    last: boolean;
    firstName: string;
}) {
    const by = entry.from_stage
        ? entry.changed_by
        : `Submitted by ${firstName}`;

    return (
        <li className="grid grid-cols-[20px_1fr] gap-3">
            <span className="flex flex-col items-center">
                <span
                    className={cn(
                        'mt-1 size-3 rounded-full',
                        !newest
                            ? 'bg-[#9AA8B3]'
                            : isClosedStage(entry.stage)
                              ? 'bg-[#C4373C] shadow-[0_0_0_3px_#FCEDEC]'
                              : 'bg-[#379F9A] shadow-[0_0_0_3px_#D9EEEB]',
                    )}
                />
                {!last && <span className="my-1 w-0.5 flex-1 bg-[#DBE3E5]" />}
            </span>
            <div className={cn('flex flex-col gap-1.5', !last && 'pb-[18px]')}>
                <span className="flex items-center gap-1.5 text-[13px]">
                    {entry.from_stage && (
                        <>
                            <span className="text-[#5D7180]">
                                {APPLICATION_STAGE_LABELS[entry.from_stage]}
                            </span>
                            <ChevronRight
                                className="size-3 text-[#9AA8B3]"
                                strokeWidth={2}
                                aria-hidden="true"
                            />
                        </>
                    )}
                    <b style={{ color: STAGE_INK[entry.stage] }}>
                        {APPLICATION_STAGE_LABELS[entry.stage]}
                    </b>
                </span>
                <span className="text-xs text-[#5D7180]">
                    {entry.changed_at && (
                        <time dateTime={entry.changed_at}>
                            {formatDate(entry.changed_at)}
                        </time>
                    )}
                    {entry.changed_at && by && ' · '}
                    {by}
                </span>
                {entry.note && (
                    <p className="rounded-md bg-[#F4F7F8] px-3 py-2.5 text-sm whitespace-pre-line">
                        {entry.note}
                    </p>
                )}
            </div>
        </li>
    );
}

DashboardApplicationShow.layout = {
    breadcrumbs: [
        { title: 'Applications', href: applications() },
        { title: 'Application details', href: '#' },
    ],
};
