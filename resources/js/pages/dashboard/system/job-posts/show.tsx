import { Head, Link, router, setLayoutProps } from '@inertiajs/react';
import {
    Archive,
    ArchiveRestore,
    Banknote,
    BriefcaseBusiness,
    Building2,
    CalendarClock,
    ChevronRight,
    ClipboardList,
    ExternalLink,
    FileText,
    GraduationCap,
    History,
    Languages,
    Layers,
    MapPin,
    Pause,
    Pencil,
    Play,
    Target,
    UserRound,
    Users,
    Zap,
} from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import type { StatusPillTone } from '@/components/dashboard/badges';
import { StageBadge, StatusPill } from '@/components/dashboard/badges';

import { DetailCard, DetailFact } from '@/components/dashboard/detail-card';
import { FormattedText } from '@/components/formatted-text';
import { KpiCard, KpiGrid } from '@/components/system/system-kpi-card';
import { DashboardPage } from '@/components/dashboard/page';
import { ConfirmDialog } from '@/components/system/confirm-dialog';
import { SystemRowMenu } from '@/components/system/system-row-menu';
import {
    DISPLAY_STATUS_LABELS,
    reopeningNeedsNewDate,
    todayIso,
} from '@/data/system/selectors';
import {
    AVAILABILITY_LABELS,
    type Availability,
    type ContractType,
    type EducationLevel,
    type GenderRequirement,
    type RecruitmentType,
} from '@/data/system/types';
import {
    APPLICATION_STAGE_LABELS,
    type ApplicationStageValue,
} from '@/types/dashboard-application';
import type { JobPostDisplayStatus } from '@/types/job-post';
import type { SystemJobPostDetails } from '@/types/system-job-post';
import { formatJobPostSalary } from '@/lib/job-post-salary';
import { cn } from '@/lib/utils';
import { show as publicJob } from '@/routes/jobs';
import { Input } from '@/components/ui/input';
import { jobPostDialogCopy } from '@/data/system/job-post-dialog-copy';
import { ModalField, modalInputClasses } from '@/components/modal';
import * as system from '@/routes/dashboard/system';
import { show as applicantShow } from '@/routes/dashboard/system/applicants';
import { show as agencyShow } from '@/routes/dashboard/system/agencies';
import {
    edit as jobPostEdit,
    status as jobPostStatus,
} from '@/routes/dashboard/system/job-posts';
import {
    PageHeaderMeta,
    PageHeaderTile,
} from '@/components/dashboard/page-header';
import { PageHeader } from '@/components/dashboard/page-header';
import { getNameInitials } from '@/lib/name-initials';
import { Button } from '@/components/ui/button';

/**
 * One job post, in full (§8.2 of `docs/database.md`).
 *
 * The record view a superadmin opens from the list: what the job post asks
 * for, who posted it, who applied, and the reversible status verbs. The
 * sections exist because these questions have different answers — the
 * screening questions are a different surface from the applications, and
 * both differ from amending the post itself.
 *
 * The stored status is only ever `pending | closed | archived`; the pill
 * shows the *display* status (`active | expired | closed | archived`) that
 * applicants and agencies actually read. Data comes from
 * `SystemJobPostController::show`; status changes post to its `status` route.
 */

/** Display status is what the operator reads, so tones are keyed off it. */
const POST_TONE: Record<JobPostDisplayStatus, StatusPillTone> = {
    active: 'success',
    expired: 'warning',
    closed: 'neutral',
    archived: 'neutral',
};

/** Stored enums render as words; these are the console's labels (§6.1). */
const CONTRACT_LABELS: Record<ContractType, string> = {
    permanent: 'Permanent',
    fixed: 'Fixed-term',
    seasonal: 'Seasonal',
};

const EDUCATION_LABELS: Record<EducationLevel, string> = {
    secondary: 'Secondary',
    vocational: 'Vocational',
    bachelor: 'Bachelor’s degree',
    master: 'Master’s degree',
};

const GENDER_LABELS: Record<GenderRequirement, string> = {
    any: 'Any',
    male: 'Male',
    female: 'Female',
};

const RECRUITMENT_LABELS: Record<RecruitmentType, string> = {
    joborder: 'Job order',
    manpooling: 'Manpower pooling',
};

function shortDate(value: string): string {
    return new Date(
        value.length === 10 ? `${value}T00:00:00` : value,
    ).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
    });
}

function timeOfDay(value: string): string {
    return new Date(value).toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit',
    });
}

const AUDIT_TITLES: Record<string, string> = {
    'job_post.created': 'Job post created',
    'job_post.updated': 'Job post updated',
    'job_post.closed': 'Job post closed',
    'job_post.opened': 'Job post reopened',
    'job_post.archived': 'Job post archived',
    'job_post.restored': 'Job post restored',
};

type PendingAction = 'close' | 'reopen' | 'archive' | 'restore';

function formatDate(value: string): string {
    return new Date(value).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
    });
}

/** "English (fluent)" style labels from the stored lowercase values. */
function sentence(value: string): string {
    return value.charAt(0).toUpperCase() + value.slice(1).replace(/_/g, ' ');
}

/**
 * Whole days from today to a closing date. Positive means still ahead;
 * a post with no closing date never reaches this helper.
 */
function daysUntil(value: string): number {
    const closing = Date.parse(`${value}T00:00:00Z`);
    const today = Date.parse(`${todayIso()}T00:00:00Z`);

    return Math.round((closing - today) / 86_400_000);
}

/** Countdown line under the closing-date KPI. */
function closingCountdown(post: SystemJobPostDetails): string {
    if (post.closing_date === null) {
        return 'No closing date — never expires';
    }

    const days = daysUntil(post.closing_date);

    if (days > 1) {
        return `Closes in ${days} days`;
    }

    if (days === 1) {
        return 'Closes tomorrow';
    }

    if (days === 0) {
        return 'Closes today';
    }

    return days === -1
        ? 'Date passed 1 day ago'
        : `Date passed ${-days} days ago`;
}

function experienceLabel(post: SystemJobPostDetails): string {
    const { min_experience_years: min, max_experience_years: max } = post;

    if (min === null && max === null) {
        return 'No experience required';
    }

    if (min !== null && max !== null) {
        return min === max ? `${min} years` : `${min}–${max} years`;
    }

    if (min !== null) {
        return `${min}+ years`;
    }

    return max === null ? 'No experience required' : `Up to ${max} years`;
}

export default function SystemJobPostShow({
    post,
}: {
    post: SystemJobPostDetails;
}) {
    const [pending, setPending] = useState<PendingAction | null>(null);
    const [newClosingDate, setNewClosingDate] = useState('');
    const [reopenError, setReopenError] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);

    setLayoutProps({
        breadcrumbs: [
            { title: 'Job posts', href: system.jobPosts() },
            { title: post.job_title, href: '#' },
        ],
    });

    const displayStatus = post.display_status;
    const agency = post.agency;
    const pathway = agency.pathway;
    const poster = post.poster;
    const salary = formatJobPostSalary(post);
    const needsNewDateToReopen = reopeningNeedsNewDate({
        closingDate: post.closing_date,
    });

    function requestAction(next: PendingAction) {
        setPending(next);
        setNewClosingDate('');
        setReopenError(null);
    }

    function confirmPending() {
        if (!pending) {
            return;
        }

        // Reopening a post whose closing date has passed needs a new date, or it would come straight back as expired.
        if (pending === 'reopen' && needsNewDateToReopen) {
            const picked = newClosingDate.trim();

            if (picked === '' || picked < todayIso()) {
                setReopenError(
                    'Pick today or a later date — the old closing date has passed.',
                );
                return;
            }
        }

        router.post(
            jobPostStatus({ jobPost: post.id }).url,
            {
                action: pending,
                closing_date:
                    pending === 'reopen' && needsNewDateToReopen
                        ? newClosingDate.trim()
                        : null,
            },
            {
                preserveScroll: true,
                onStart: () => setSaving(true),
                onFinish: () => setSaving(false),
                onSuccess: () => {
                    setPending(null);
                    setNewClosingDate('');
                    setReopenError(null);
                },
                onError: (errors) => {
                    if (errors.closing_date) {
                        setReopenError(errors.closing_date);
                        return;
                    }

                    toast.error(
                        errors.action ?? 'That didn’t save. Try again.',
                    );
                },
            },
        );
    }

    function pendingCopy(kind: PendingAction) {
        return jobPostDialogCopy(
            kind,
            { jobTitle: post.job_title, closingDate: post.closing_date },
            totalApplications,
        );
    }

    const stageCount = (stage: ApplicationStageValue) =>
        post.stage_counts[stage] ?? 0;
    const totalApplications = Object.values(post.stage_counts).reduce<number>(
        (sum, count) => sum + (count ?? 0),
        0,
    );
    const interviewCount = stageCount('for_interview');
    const hiredCount = stageCount('endorsed');
    const stillOpen = Math.max(
        0,
        post.vacant_positions - interviewCount - hiredCount,
    );
    const daysLeft =
        post.closing_date === null
            ? 0
            : Math.max(0, daysUntil(post.closing_date));
    const windowPct = (() => {
        if (post.closing_date === null) {
            return 0;
        }

        if (displayStatus !== 'active') {
            return 100;
        }

        const start = new Date(post.created_at).getTime();
        const end = new Date(`${post.closing_date}T23:59:59`).getTime();

        return Math.min(
            100,
            Math.max(
                0,
                ((Date.now() - start) / Math.max(1, end - start)) * 100,
            ),
        );
    })();
    const facts = [
        {
            icon: Layers,
            label: 'Category',
            value: post.category ?? '—',
        },
        {
            icon: FileText,
            label: 'Contract',
            value: CONTRACT_LABELS[post.contract_type as ContractType],
        },
        {
            icon: ClipboardList,
            label: 'Recruitment',
            value: RECRUITMENT_LABELS[post.recruitment_type as RecruitmentType],
        },
        { icon: History, label: 'Experience', value: experienceLabel(post) },
        {
            icon: GraduationCap,
            label: 'Education',
            value: EDUCATION_LABELS[post.education_level as EducationLevel],
        },
        {
            icon: Languages,
            label: 'Languages',
            value:
                post.languages.length === 0
                    ? 'Not required'
                    : post.languages
                          .map(
                              (entry) =>
                                  `${sentence(entry.language)} (${entry.proficiency.toLowerCase()})`,
                          )
                          .join(', '),
        },
        {
            icon: UserRound,
            label: 'Gender',
            value: GENDER_LABELS[post.gender_requirement as GenderRequirement],
        },
        {
            icon: Banknote,
            label: 'Salary',
            value:
                salary.period === 'mo'
                    ? `${salary.amount} / month`
                    : salary.amount,
        },
    ];
    const changeLog = post.audit.map((entry) => ({
        id: entry.id,
        createdAt: entry.created_at,
        time: timeOfDay(entry.created_at),
        title: AUDIT_TITLES[entry.action] ?? sentence(entry.action),
        note: entry.actor_name ?? '',
    }));

    const copy = pending ? pendingCopy(pending) : null;

    return (
        <>
            <Head title={post.job_title} />

            <DashboardPage>
                <PageHeader
                    leading={
                        <PageHeaderTile>
                            <Zap className="size-8" strokeWidth={1.8} />
                        </PageHeaderTile>
                    }
                    title={post.job_title}
                    badges={
                        <>
                            <StatusPill
                                tone={POST_TONE[displayStatus]}
                                dot
                                data-testid="status-job-post"
                            >
                                {DISPLAY_STATUS_LABELS[displayStatus]}
                            </StatusPill>
                            {post.is_urgent && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-[#FCEDEC] px-2.5 py-[3px] text-xs font-bold text-[#C4373C]">
                                    <Zap
                                        className="size-3"
                                        strokeWidth={2.2}
                                        aria-hidden="true"
                                    />
                                    Urgent
                                </span>
                            )}
                            {pathway !== null && (
                                <span className="rounded-full bg-[#EEF1F3] px-2.5 py-[3px] text-xs font-bold text-[#3E5466]">
                                    {pathway === 'landbased'
                                        ? 'Landbased'
                                        : 'Seabased'}
                                </span>
                            )}
                        </>
                    }
                    meta={
                        <>
                            <PageHeaderMeta icon={Building2}>
                                {agency ? (
                                    <Link
                                        href={agencyShow({
                                            agency: agency.id,
                                        })}
                                        className="font-semibold text-[#1F6F66]! hover:text-[#102A43]!"
                                    >
                                        {agency.name}
                                    </Link>
                                ) : (
                                    'Agency not found'
                                )}
                            </PageHeaderMeta>
                            <PageHeaderMeta icon={MapPin}>
                                {post.work_location}
                            </PageHeaderMeta>
                            <PageHeaderMeta icon={CalendarClock}>
                                Posted {formatDate(post.created_at)}
                                {poster ? ` by ${poster.name}` : ''}
                            </PageHeaderMeta>
                        </>
                    }
                    actions={
                        <>
                            {displayStatus === 'active' && (
                                <Button asChild variant="secondary" size="md">
                                    <a
                                        href={publicJob(post.id).url}
                                        target="_blank"
                                        rel="noreferrer"
                                    >
                                        <ExternalLink
                                            className="size-4"
                                            strokeWidth={2}
                                            aria-hidden="true"
                                        />
                                        Public post
                                    </a>
                                </Button>
                            )}
                            <Button variant="secondary" size="md" asChild>
                                <Link
                                    href={jobPostEdit({ jobPost: post.id })}
                                    data-testid="button-job-post-edit"
                                >
                                    <Pencil
                                        className="size-4"
                                        strokeWidth={2}
                                        aria-hidden="true"
                                    />
                                    Edit job post
                                </Link>
                            </Button>
                            <SystemRowMenu
                                label="Job post actions"
                                testId="job-post-menu"
                                triggerClassName="size-11 rounded-md border border-[#DBE3E5] bg-white text-[#102A43]"
                                actions={
                                    displayStatus === 'archived'
                                        ? [
                                              {
                                                  label: 'Restore job post',
                                                  icon: ArchiveRestore,
                                                  testId: 'menu-restore-job-post',
                                                  onSelect: () =>
                                                      requestAction('restore'),
                                              },
                                          ]
                                        : [
                                              ...(post.status === 'closed'
                                                  ? [
                                                        {
                                                            label: 'Reopen job post',
                                                            icon: Play,
                                                            testId: 'menu-reopen-job-post',
                                                            onSelect: () =>
                                                                requestAction(
                                                                    'reopen',
                                                                ),
                                                        },
                                                    ]
                                                  : [
                                                        {
                                                            label: 'Close job post',
                                                            icon: Pause,
                                                            testId: 'menu-close-job-post',
                                                            onSelect: () =>
                                                                requestAction(
                                                                    'close',
                                                                ),
                                                        },
                                                    ]),
                                              {
                                                  label: 'Archive job post',
                                                  icon: Archive,
                                                  destructive: true,
                                                  hint: 'Stops it appearing everywhere',
                                                  testId: 'menu-archive-job-post',
                                                  onSelect: () =>
                                                      requestAction('archive'),
                                              },
                                          ]
                                }
                            />
                        </>
                    }
                />

                <KpiGrid>
                    <KpiCard
                        label="Vacancies"
                        value={post.vacant_positions}
                        caption={
                            hiredCount === 0
                                ? 'None filled yet'
                                : `${hiredCount} filled`
                        }
                        icon={Target}
                        tone="teal"
                        data-testid="kpi-job-post-vacancies"
                    />
                    <KpiCard
                        label="Applications"
                        value={totalApplications}
                        caption={`${interviewCount} in interview · ${post.archived_applications} archived`}
                        icon={Users}
                        tone="violet"
                        data-testid="kpi-job-post-applicants"
                    />
                    <KpiCard
                        label={displayStatus === 'active' ? 'Closes' : 'Closed'}
                        value={
                            post.closing_date === null
                                ? 'None'
                                : shortDate(post.closing_date)
                        }
                        caption={
                            displayStatus === 'active' &&
                            post.closing_date !== null
                                ? `In ${daysLeft} ${daysLeft === 1 ? 'day' : 'days'}`
                                : closingCountdown(post)
                        }
                        icon={CalendarClock}
                        tone="amber"
                        data-testid="kpi-job-post-closing"
                    />
                    <KpiCard
                        label="Salary"
                        value={salary.amount}
                        caption={
                            salary.period === 'mo'
                                ? 'Per month'
                                : 'No salary range set'
                        }
                        icon={Banknote}
                        tone="emerald"
                        data-testid="kpi-job-post-salary"
                    />
                </KpiGrid>

                <div className="flex flex-wrap items-start gap-5">
                    <div className="flex min-w-0 flex-[2_1_560px] flex-col gap-5">
                        <DetailCard
                            title="About the job"
                            icon={
                                <BriefcaseBusiness
                                    className="size-[18px] text-[#1F6F66]"
                                    strokeWidth={1.8}
                                    aria-hidden="true"
                                />
                            }
                        >
                            <div className="flex flex-col gap-[18px] p-5">
                                {post.job_description && (
                                    <FormattedText
                                        value={post.job_description}
                                        className="text-[15px] leading-[1.65] text-[#17334B]"
                                    />
                                )}
                                <div className="grid grid-cols-[repeat(auto-fit,minmax(190px,1fr))] gap-2.5">
                                    {facts.map((fact) => (
                                        <DetailFact
                                            key={fact.label}
                                            icon={
                                                <fact.icon
                                                    className="size-[17px]"
                                                    strokeWidth={1.8}
                                                />
                                            }
                                            label={fact.label}
                                            value={fact.value}
                                        />
                                    ))}
                                </div>
                            </div>
                        </DetailCard>

                        <DetailCard
                            title="Applications"
                            icon={
                                <Users
                                    className="size-[18px] text-[#1F6F66]"
                                    strokeWidth={1.8}
                                    aria-hidden="true"
                                />
                            }
                            className="overflow-hidden"
                            aside={
                                // shortcut: superadmin Applications still runs on demo data, so this search finds nothing real until it is connected.
                                <Link
                                    href={system.applications({
                                        query: {
                                            q:
                                                post.job_order_number ??
                                                post.job_title,
                                        },
                                    })}
                                    className="inline-flex min-h-8 items-center gap-1 text-sm font-semibold text-[#1F6F66]! hover:text-[#102A43]!"
                                >
                                    All applications
                                    <ChevronRight
                                        className="size-4"
                                        strokeWidth={2}
                                        aria-hidden="true"
                                    />
                                </Link>
                            }
                        >
                            <div className="flex flex-wrap items-center gap-4 border-b border-[#EEF2F4] px-5 py-3.5">
                                <span className="text-[13px] text-[#5D7180]">
                                    Hiring progress
                                </span>
                                <div
                                    role="img"
                                    aria-label={`${post.vacant_positions} vacancies: ${interviewCount} in interview, ${stillOpen} still open`}
                                    className="flex h-3 flex-[1_1_240px] gap-[3px] overflow-hidden rounded"
                                >
                                    {interviewCount > 0 && (
                                        <span
                                            className="bg-[#6B4FC8]"
                                            style={{ flex: interviewCount }}
                                        />
                                    )}
                                    {hiredCount > 0 && (
                                        <span
                                            className="bg-[#1F7A4D]"
                                            style={{ flex: hiredCount }}
                                        />
                                    )}
                                    {stillOpen > 0 && (
                                        <span
                                            className="bg-[#E3E9EC]"
                                            style={{ flex: stillOpen }}
                                        />
                                    )}
                                </div>
                                <span className="flex flex-wrap gap-3.5 text-[13px] text-[#3E5466]">
                                    <span className="inline-flex items-center gap-1.5">
                                        <span className="size-2.5 rounded-[3px] bg-[#6B4FC8]" />
                                        In interview{' '}
                                        <b className="text-[#102A43]">
                                            {interviewCount}
                                        </b>
                                    </span>
                                    {hiredCount > 0 && (
                                        <span className="inline-flex items-center gap-1.5">
                                            <span className="size-2.5 rounded-[3px] bg-[#1F7A4D]" />
                                            Hired{' '}
                                            <b className="text-[#102A43]">
                                                {hiredCount}
                                            </b>
                                        </span>
                                    )}
                                    <span className="inline-flex items-center gap-1.5">
                                        <span className="size-2.5 rounded-[3px] bg-[#E3E9EC] shadow-[inset_0_0_0_1px_#C9D3D8]" />
                                        Still open{' '}
                                        <b className="text-[#102A43]">
                                            {stillOpen}
                                        </b>
                                    </span>
                                </span>
                            </div>
                            <div className="overflow-x-auto">
                                <table className="w-full min-w-[600px] border-separate border-spacing-0 text-sm [&_tbody_th]:border-b [&_tbody_th]:border-[#DBE3E5] [&_tbody_th]:px-3 [&_tbody_th]:py-2 [&_tbody_th]:pl-5 [&_tbody_th]:text-left [&_tbody_th]:font-normal [&_tbody_tr:last-child>*]:border-b-0 [&_td]:h-[77px] [&_td]:border-b [&_td]:border-[#DBE3E5] [&_td]:px-3 [&_td]:py-2 [&_td:last-child]:pr-5 [&_thead_th]:border-b [&_thead_th]:border-[#DBE3E5] [&_thead_th]:bg-[#F4F7F8] [&_thead_th]:px-3 [&_thead_th]:py-2.5 [&_thead_th]:text-left [&_thead_th]:text-[11px] [&_thead_th]:font-semibold [&_thead_th]:tracking-[0.08em] [&_thead_th]:whitespace-nowrap [&_thead_th]:text-[#3E5466] [&_thead_th]:uppercase [&_thead_th:first-child]:pl-5 [&_thead_th:last-child]:pr-5">
                                    <thead>
                                        <tr>
                                            <th scope="col" className="w-[38%]">
                                                Applicant
                                            </th>
                                            <th scope="col" className="w-[17%]">
                                                Applied
                                            </th>
                                            <th scope="col" className="w-[17%]">
                                                Stage
                                            </th>
                                            <th scope="col" className="w-[17%]">
                                                Can start
                                            </th>
                                            <th
                                                scope="col"
                                                className="w-[11%] text-right!"
                                            >
                                                Action
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {post.recent_applications.map(
                                            (application) => {
                                                const name =
                                                    application.applicant_name ??
                                                    `Applicant #${application.applicant_user_id}`;

                                                return (
                                                    <tr
                                                        key={application.id}
                                                        data-testid={`job-post-application-${application.id}`}
                                                    >
                                                        <th scope="row">
                                                            <div className="flex items-center gap-2.5">
                                                                <span
                                                                    aria-hidden="true"
                                                                    className="flex size-[34px] shrink-0 items-center justify-center rounded-full bg-[#D9EEEB] text-xs font-bold text-[#1F6F66]"
                                                                >
                                                                    {getNameInitials(
                                                                        name,
                                                                    )}
                                                                </span>
                                                                <span className="min-w-0">
                                                                    <b className="block font-semibold text-[#102A43]">
                                                                        {name}
                                                                    </b>
                                                                    <span className="text-xs text-[#5D7180]">
                                                                        {application.applicant_email ??
                                                                            'No account on file'}
                                                                    </span>
                                                                </span>
                                                            </div>
                                                        </th>
                                                        <td>
                                                            {formatDate(
                                                                application.submitted_at,
                                                            )}
                                                        </td>
                                                        <td>
                                                            <StageBadge
                                                                stage={
                                                                    APPLICATION_STAGE_LABELS[
                                                                        application
                                                                            .stage
                                                                    ]
                                                                }
                                                            />
                                                        </td>
                                                        <td>
                                                            {application.availability ===
                                                            null ? (
                                                                <span className="text-[#5D7180]">
                                                                    Not given
                                                                </span>
                                                            ) : (
                                                                AVAILABILITY_LABELS[
                                                                    application.availability as Availability
                                                                ]
                                                            )}
                                                        </td>
                                                        <td className="text-right">
                                                            <Link
                                                                href={applicantShow(
                                                                    {
                                                                        applicant:
                                                                            application.applicant_user_id,
                                                                    },
                                                                )}
                                                                className="font-semibold text-[#1F6F66]! hover:text-[#102A43]!"
                                                            >
                                                                View
                                                            </Link>
                                                        </td>
                                                    </tr>
                                                );
                                            },
                                        )}
                                        {post.recent_applications.length ===
                                            0 && (
                                            <tr>
                                                <td
                                                    colSpan={5}
                                                    className="pl-5! text-[#5D7180]"
                                                >
                                                    No applications yet.
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                            {post.archived_applications > 0 && (
                                <p className="border-t border-[#DBE3E5] bg-[#F9FBFB] px-5 py-3 text-[13px] text-[#5D7180]">
                                    {post.archived_applications} more{' '}
                                    {post.archived_applications === 1
                                        ? 'application is'
                                        : 'applications are'}{' '}
                                    archived and hidden.
                                </p>
                            )}
                        </DetailCard>
                    </div>

                    <aside className="flex min-w-0 flex-[1_1_320px] flex-col gap-5">
                        <DetailCard
                            title="Posting window"
                            aside={
                                <span
                                    className={cn(
                                        'rounded-full px-2.5 py-[3px] text-xs font-bold',
                                        displayStatus === 'active'
                                            ? 'bg-[#FDF1DE] text-[#8A5308]'
                                            : 'bg-[#EEF1F3] text-[#3E5466]',
                                    )}
                                >
                                    {displayStatus === 'active' &&
                                    post.closing_date !== null
                                        ? `${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} left`
                                        : DISPLAY_STATUS_LABELS[displayStatus]}
                                </span>
                            }
                        >
                            <div className="flex flex-col gap-2.5 px-5 pt-[18px] pb-5">
                                <div
                                    role="img"
                                    aria-label={`Posted ${shortDate(post.created_at)}${post.closing_date ? `, closes ${shortDate(post.closing_date)}` : ''}`}
                                    className="relative h-2.5 rounded-[5px] bg-[#E3E9EC]"
                                >
                                    <span
                                        className="absolute inset-y-0 left-0 rounded-[5px]"
                                        style={{
                                            width: `${windowPct}%`,
                                            background:
                                                displayStatus === 'active'
                                                    ? '#379F9A'
                                                    : '#9AA8B3',
                                        }}
                                    />
                                    {displayStatus === 'active' && (
                                        <span
                                            className="absolute top-1/2 size-[22px] -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-[#183B56] bg-white"
                                            style={{ left: `${windowPct}%` }}
                                        />
                                    )}
                                </div>
                                <div className="flex justify-between text-[13px] text-[#5D7180]">
                                    <span>
                                        <b className="block text-[#17334B]">
                                            {shortDate(post.created_at)}
                                        </b>
                                        Posted
                                    </span>
                                    {displayStatus === 'active' && (
                                        <span className="text-center">
                                            <b className="block text-[#17334B]">
                                                {shortDate(todayIso())}
                                            </b>
                                            Today
                                        </span>
                                    )}
                                    <span className="text-right">
                                        <b className="block text-[#17334B]">
                                            {post.closing_date
                                                ? shortDate(post.closing_date)
                                                : 'No date'}
                                        </b>
                                        {displayStatus === 'active'
                                            ? 'Closes'
                                            : 'Closed'}
                                    </span>
                                </div>
                            </div>
                        </DetailCard>

                        <DetailCard
                            title="Agency and contact"
                            aside={
                                agency && (
                                    <Link
                                        href={agencyShow({ agency: agency.id })}
                                        className="inline-flex min-h-8 items-center gap-1 text-sm font-semibold text-[#1F6F66]! hover:text-[#102A43]!"
                                    >
                                        Agency
                                        <ChevronRight
                                            className="size-4"
                                            strokeWidth={2}
                                            aria-hidden="true"
                                        />
                                    </Link>
                                )
                            }
                        >
                            {agency && (
                                <div className="flex items-center gap-3 border-b border-[#EEF2F4] px-5 py-4">
                                    <span
                                        aria-hidden="true"
                                        className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-[#EEF1F3] text-sm font-bold text-[#183B56]"
                                    >
                                        {getNameInitials(agency.name)}
                                    </span>
                                    <span className="min-w-0">
                                        <b className="block text-[15px] font-semibold text-[#102A43]">
                                            {agency.name}
                                        </b>
                                        <span className="text-[13px] text-[#5D7180]">
                                            {[
                                                agency.headquarters_city,
                                                agency.pathway === 'landbased'
                                                    ? 'Landbased'
                                                    : 'Seabased',
                                                agency.suspended
                                                    ? 'Suspended'
                                                    : 'Active',
                                            ]
                                                .filter(Boolean)
                                                .join(' · ')}
                                        </span>
                                    </span>
                                </div>
                            )}
                            <div className="px-5 pt-4 pb-5">
                                <dl className="grid grid-cols-[110px_1fr] gap-x-3 gap-y-2.5 text-sm [&_dd]:min-w-0 [&_dd]:break-words [&_dd]:text-[#17334B] [&_dt]:text-[#5D7180]">
                                    <dt>Contact</dt>
                                    <dd>
                                        {post.contact_person_name ?? (
                                            <span className="text-[#5D7180]">
                                                Not given
                                            </span>
                                        )}
                                    </dd>
                                    <dt>Email</dt>
                                    <dd>
                                        {post.contact_email ? (
                                            <a
                                                href={`mailto:${post.contact_email}`}
                                                className="text-[#102A43]! underline! hover:text-[#1F6F66]!"
                                            >
                                                {post.contact_email}
                                            </a>
                                        ) : (
                                            <span className="text-[#5D7180]">
                                                Not given
                                            </span>
                                        )}
                                    </dd>
                                    <dt>Phone</dt>
                                    <dd>
                                        {post.contact_phone ?? (
                                            <span className="text-[#5D7180]">
                                                Not given
                                            </span>
                                        )}
                                    </dd>
                                    <dt>Posted by</dt>
                                    <dd>
                                        {poster?.name ?? '—'}
                                        {poster && (
                                            <>
                                                <br />
                                                <span className="text-xs text-[#5D7180]">
                                                    {poster.email}
                                                </span>
                                            </>
                                        )}
                                    </dd>
                                </dl>
                            </div>
                        </DetailCard>

                        <DetailCard
                            title="Recent changes"
                            aside={
                                <Link
                                    href={system.auditLog()}
                                    className="inline-flex min-h-8 items-center gap-1 text-sm font-semibold text-[#1F6F66]! hover:text-[#102A43]!"
                                >
                                    Audit log
                                    <ChevronRight
                                        className="size-4"
                                        strokeWidth={2}
                                        aria-hidden="true"
                                    />
                                </Link>
                            }
                        >
                            <ol className="px-5 pt-1.5 pb-3.5 text-sm">
                                {changeLog.map((entry) => (
                                    <li
                                        key={entry.id}
                                        className="grid grid-cols-[64px_1fr] gap-3 border-b border-[#EEF2F4] py-2.5 last:border-b-0"
                                    >
                                        <span className="text-xs leading-[1.4] text-[#5D7180]">
                                            {shortDate(entry.createdAt)}
                                            {entry.time && (
                                                <>
                                                    <br />
                                                    {entry.time}
                                                </>
                                            )}
                                        </span>
                                        <span>
                                            <b className="font-semibold">
                                                {entry.title}
                                            </b>
                                            {entry.note && (
                                                <>
                                                    <br />
                                                    <span className="text-[13px] text-[#5D7180]">
                                                        {entry.note}
                                                    </span>
                                                </>
                                            )}
                                        </span>
                                    </li>
                                ))}
                            </ol>
                        </DetailCard>

                        <section className="min-w-0 rounded-[10px] border border-[#F0C9CB] bg-white">
                            <h2 className="border-b border-[#F3DADB] px-5 py-4 font-serif text-[17px] font-bold text-[#B0303A]">
                                Moderation
                            </h2>
                            <div className="flex flex-col px-5 pt-1.5 pb-3.5 text-sm">
                                {displayStatus === 'archived' ? (
                                    <div className="flex items-center gap-3 py-2.5">
                                        <span className="min-w-0 flex-1">
                                            <b className="font-semibold">
                                                Restore job post
                                            </b>
                                            <br />
                                            <span className="text-[13px] text-[#5D7180]">
                                                Shows it again where it was
                                                listed.
                                            </span>
                                        </span>
                                        <Button
                                            variant="secondary"
                                            size="md"
                                            type="button"
                                            onClick={() =>
                                                requestAction('restore')
                                            }
                                        >
                                            Restore
                                        </Button>
                                    </div>
                                ) : (
                                    <>
                                        <div className="flex items-center gap-3 border-b border-[#EEF2F4] py-2.5">
                                            <span className="min-w-0 flex-1">
                                                <b className="font-semibold">
                                                    {post.status === 'closed'
                                                        ? 'Reopen job post'
                                                        : 'Close job post'}
                                                </b>
                                                <br />
                                                <span className="text-[13px] text-[#5D7180]">
                                                    {post.status === 'closed'
                                                        ? 'Takes applications again.'
                                                        : 'Stops new applications now.'}
                                                </span>
                                            </span>
                                            <Button
                                                variant="secondary"
                                                size="md"
                                                type="button"
                                                onClick={() =>
                                                    requestAction(
                                                        post.status === 'closed'
                                                            ? 'reopen'
                                                            : 'close',
                                                    )
                                                }
                                                data-testid="button-job-post-close"
                                            >
                                                {post.status === 'closed'
                                                    ? 'Reopen'
                                                    : 'Close'}
                                            </Button>
                                        </div>
                                        <div className="flex items-center gap-3 pt-2.5">
                                            <span className="min-w-0 flex-1">
                                                <b className="font-semibold">
                                                    Archive job post
                                                </b>
                                                <br />
                                                <span className="text-[13px] text-[#5D7180]">
                                                    Hides it everywhere. It can
                                                    be restored.
                                                </span>
                                            </span>
                                            <Button
                                                variant="secondary"
                                                size="md"
                                                type="button"
                                                onClick={() =>
                                                    requestAction('archive')
                                                }
                                                data-testid="button-job-post-archive"
                                            >
                                                Archive
                                            </Button>
                                        </div>
                                    </>
                                )}
                            </div>
                        </section>
                    </aside>
                </div>
            </DashboardPage>

            {pending && copy && (
                <ConfirmDialog
                    open
                    onOpenChange={(open) => {
                        if (!open) {
                            setPending(null);
                            setNewClosingDate('');
                            setReopenError(null);
                        }
                    }}
                    title={copy.title}
                    description={copy.description}
                    consequences={copy.consequences}
                    confirmLabel={copy.confirmLabel}
                    destructive={copy.destructive}
                    pause={copy.pause}
                    data-testid={copy.testId}
                    busy={saving}
                    onConfirm={confirmPending}
                >
                    {pending === 'reopen' && needsNewDateToReopen && (
                        <ModalField
                            label="New closing date"
                            htmlFor="reopen-closing-date"
                            error={reopenError ?? undefined}
                            hint="The current closing date has passed, so pick a new one."
                        >
                            <Input
                                id="reopen-closing-date"
                                type="date"
                                required
                                value={newClosingDate}
                                onChange={(event) => {
                                    setNewClosingDate(event.target.value);
                                    setReopenError(null);
                                }}
                                aria-invalid={reopenError ? true : undefined}
                                className={modalInputClasses}
                                data-testid="input-reopen-closing-date"
                            />
                        </ModalField>
                    )}
                </ConfirmDialog>
            )}
        </>
    );
}

SystemJobPostShow.layout = {
    breadcrumbs: [
        { title: 'Job posts', href: system.jobPosts() },
        { title: 'Job post details', href: '#' },
    ],
};
