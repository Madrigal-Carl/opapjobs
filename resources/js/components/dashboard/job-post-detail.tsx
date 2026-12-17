import { Head, Link, router } from '@inertiajs/react';
import {
    Banknote,
    BriefcaseBusiness,
    Building2,
    CalendarClock,
    ChevronRight,
    ClipboardList,
    Eye,
    FileText,
    GraduationCap,
    History,
    Languages,
    Layers,
    MapPin,
    Pencil,
    Target,
    User,
    Users,
    Zap,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { KpiCard, KpiGrid } from '@/components/dashboard/kpi-card';
import { FormattedText } from '@/components/formatted-text';
import {
    CONTRACT_LABELS,
    EDUCATION_LABELS,
    GENDER_LABELS,
    PROFICIENCY_LABELS,
} from '@/data/job-attributes';
import { useInitials } from '@/hooks/use-initials';
import { formatJobPostSalary } from '@/lib/job-post-salary';
import { DetailCard, DetailFact } from '@/components/dashboard/detail-card';
import { cn } from '@/lib/utils';
import { JobPostPreviewDialog } from '@/components/dashboard/job-post-preview-dialog';
import type { EditableJobPost, JobPostFormProps } from '@/data/job-form';
import { fromJobPostPayload } from '@/data/job-form';
import { buildJobPostPreview } from '@/data/job-post-preview';
import { show as applicationPage } from '@/routes/dashboard/applications';
import type { ApplicationStage } from '@/types/application';
import type {
    EducationLevel,
    GenderRequirement,
    LanguageProficiency,
} from '@/types/job';
import type { JobPostDisplayStatus } from '@/types/job-post';
import {
    PageHeader,
    PageHeaderMeta,
    PageHeaderTile,
} from '@/components/dashboard/page-header';
import { DashboardPage } from '@/components/dashboard/page';
import { Button } from '@/components/ui/button';

type JobDetail = {
    id: number;
    job_title: string;
    job_order_number: string | null;
    work_location: string;
    recruitment_type: 'joborder' | 'manpooling';
    contract_type: 'permanent' | 'fixed' | 'seasonal';
    salary_currency: string | null;
    monthly_salary_min: string | null;
    monthly_salary_max: string | null;
    education_level: EducationLevel | null;
    min_experience_years: number | null;
    max_experience_years: number | null;
    gender_requirement: GenderRequirement;
    job_description: string | null;
    vacant_positions: number;
    contact_person_name: string | null;
    contact_email: string | null;
    contact_phone: string | null;
    display_status: JobPostDisplayStatus;
    pathway: 'landbased' | 'seabased' | null;
    agency: { id: number; name: string; suspended: boolean } | null;
    category: string | null;
    subcategory: string | null;
    closing_date: string | null;
    created_at: string;
    poster: { name: string; email: string } | null;
    languages: { language: string; proficiency: LanguageProficiency }[];
};

type Applicant = {
    id: number;
    name: string;
    stage: ApplicationStage;
    submitted_at: string;
    interview_at: string | null;
};

type Activity = { action: string; actor: string | null; created_at: string };

const dateLong = (iso: string) =>
    new Date(iso).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
    });
const dateShort = (iso: string) =>
    new Date(iso.length === 10 ? `${iso}T00:00:00` : iso).toLocaleDateString(
        'en-US',
        {
            month: 'short',
            day: 'numeric',
        },
    );
const dateTime = (iso: string) =>
    new Date(iso).toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
    });
const capitalize = (value: string) =>
    value.charAt(0).toUpperCase() + value.slice(1);

const STATUS_PILL: Record<
    JobPostDisplayStatus,
    { bg: string; ink: string; dot: string; label: string }
> = {
    active: { bg: '#E2F3EA', ink: '#1F7A4D', dot: '#1F8A5B', label: 'Active' },
    expired: {
        bg: '#FDF5E3',
        ink: '#A86A0C',
        dot: '#E5A32B',
        label: 'Expired',
    },
    closed: { bg: '#FCEDEC', ink: '#C4373C', dot: '#C4373C', label: 'Closed' },
    archived: {
        bg: '#EEF1F3',
        ink: '#3E5466',
        dot: '#9AA8B3',
        label: 'Archived',
    },
};

const STAGE_PILL: Record<ApplicationStage, string> = {
    Pending: 'bg-[#FDF5E3] text-[#A86A0C]',
    Reviewed: 'bg-[#D9EEEB] text-[#1F6F66]',
    Shortlisted: 'bg-[#EEF1F3] text-[#3E5466]',
    'For Interview': 'bg-[#E6EBF0] text-[#183B56]',
    Endorsed: 'bg-[#2B8580] text-white',
    'Not Selected': 'bg-[#FCEDEC] text-[#C4373C]',
    Withdrawn: 'border border-[#DBE3E5] bg-white text-[#3E5466]',
};

const ACTIVITY_LABELS: Record<string, string> = {
    'job_post.created': 'Job post created',
    'job_post.updated': 'Job post updated',
    'job_post.closed': 'Job post closed',
    'job_post.opened': 'Job post reopened',
    'job_post.archived': 'Job post archived',
    'job_post.restored': 'Job post restored',
};

/** A job title without the location some titles carry after a dash. */
export const shortJobTitle = (jobTitle: string) => jobTitle.split(' — ')[0];

/** The header menu button, sized to sit beside Edit. */
export const headerMenuClasses =
    'size-11 rounded-md border border-[#DBE3E5] bg-white text-[#102A43]';

/** What the server sends either job post page. */
export type JobPostDetailProps = {
    jobPost: JobDetail;
    applicants: Applicant[];
    activity: Activity[];
    canManage: boolean;
    /** The Edit form's data, loaded only when Preview is opened. */
    preview?: JobPostFormProps & { jobPost: EditableJobPost };
};

/**
 * One job post in full, shared by Agency staff and the superadmin console.
 * The page supplies its own links, actions menu and status changes.
 */
export function JobPostDetail({
    editUrl,
    applicationsUrl,
    agencyUrl,
    menu,
    onStatusChange,
    canRestore = false,
    jobPost,
    applicants,
    activity,
    canManage,
    preview,
}: JobPostDetailProps & {
    editUrl: string;
    /** The applications page searched for this job post. */
    applicationsUrl: (search: string) => string;
    /** Names and links the Agency; staff only ever see their own, so they leave it out. */
    agencyUrl?: (id: number) => string;
    menu: ReactNode;
    onStatusChange: (
        change: 'close' | 'reopen' | 'archive' | 'restore',
    ) => void;
    /** Keeps the actions on an archived post, with Restore. */
    canRestore?: boolean;
}) {
    const initials = useInitials();
    const [previewOpen, setPreviewOpen] = useState(false);
    const [previewLoading, setPreviewLoading] = useState(false);
    const openPreview = () => {
        if (preview) {
            setPreviewOpen(true);

            return;
        }

        router.reload({
            only: ['preview'],
            onStart: () => setPreviewLoading(true),
            onFinish: () => setPreviewLoading(false),
            onSuccess: () => setPreviewOpen(true),
        });
    };
    const title = shortJobTitle(jobPost.job_title);
    const isArchived = jobPost.display_status === 'archived';
    const showActions = canManage && (!isArchived || canRestore);
    const statusPill = STATUS_PILL[jobPost.display_status];
    const salary = formatJobPostSalary(jobPost);
    const salaryText = salary.period
        ? `${salary.amount} / month`
        : salary.amount;
    const count = (stage: ApplicationStage) =>
        applicants.filter((a) => a.stage === stage).length;
    const endorsed = count('Endorsed');
    const forInterview = count('For Interview');
    const shortlisted = count('Shortlisted');
    const stillOpen = Math.max(
        0,
        jobPost.vacant_positions - endorsed - forInterview - shortlisted,
    );
    const isOpen = jobPost.display_status === 'active';
    const experience =
        jobPost.min_experience_years === null
            ? 'Not required'
            : jobPost.max_experience_years &&
                jobPost.max_experience_years !== jobPost.min_experience_years
              ? `${jobPost.min_experience_years}–${jobPost.max_experience_years} years`
              : `${jobPost.min_experience_years}+ years`;
    const languages = jobPost.languages.length
        ? jobPost.languages
              .map(
                  (l) =>
                      `${capitalize(l.language)} (${PROFICIENCY_LABELS[l.proficiency].toLowerCase()})`,
              )
              .join(', ')
        : 'Not required';
    const closedLabel =
        jobPost.display_status === 'active' ? 'Closes' : 'Closed';
    const progress: [string, number, string][] = [
        ['Endorsed', endorsed, '#2B8580'],
        ['For interview', forInterview, '#183B56'],
        ['Shortlisted', shortlisted, '#379F9A'],
    ];

    const events = [
        ...(jobPost.display_status === 'expired' && jobPost.closing_date
            ? [
                  {
                      date: jobPost.closing_date,
                      title: 'Posting expired',
                      note: 'Closing date reached',
                  },
              ]
            : []),
        ...activity
            .filter((a) => a.action !== 'job_post.created')
            .map((a) => ({
                date: a.created_at,
                title: ACTIVITY_LABELS[a.action] ?? a.action,
                note: a.actor ?? '',
            })),
        ...(applicants.length
            ? [
                  {
                      date: applicants[applicants.length - 1].submitted_at,
                      title: `${applicants.length} application${applicants.length === 1 ? '' : 's'} received`,
                      note: 'From the public post',
                  },
              ]
            : []),
        {
            date: jobPost.created_at,
            title: 'Job post created',
            note: jobPost.poster?.name ?? '',
        },
    ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    const windowPct = (() => {
        if (!jobPost.closing_date) {
            return 0;
        }

        const start = new Date(jobPost.created_at).getTime();
        const end = new Date(`${jobPost.closing_date}T23:59:59`).getTime();

        return Math.min(
            100,
            Math.max(
                0,
                ((Date.now() - start) / Math.max(1, end - start)) * 100,
            ),
        );
    })();

    return (
        <>
            <Head title={title} />
            <DashboardPage className="gap-5 text-[#17334B]">
                <PageHeader
                    card
                    leading={
                        <PageHeaderTile>
                            <Zap className="size-8" strokeWidth={1.8} />
                        </PageHeaderTile>
                    }
                    title={title}
                    badges={
                        <>
                            <span
                                className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-[3px] text-xs font-bold"
                                style={{
                                    background: statusPill.bg,
                                    color: statusPill.ink,
                                }}
                            >
                                <span
                                    className="size-[7px] rounded-full"
                                    style={{ background: statusPill.dot }}
                                />
                                {statusPill.label}
                            </span>
                            <span
                                className={cn(
                                    'rounded-full px-2.5 py-[3px] text-xs font-bold',
                                    jobPost.recruitment_type === 'joborder'
                                        ? 'bg-[#D9EEEB] text-[#1F6F66]'
                                        : 'bg-[#E3E8F7] text-[#3B4A8F]',
                                )}
                            >
                                {jobPost.recruitment_type === 'joborder'
                                    ? 'Job order'
                                    : 'Manpooling'}
                            </span>
                            {jobPost.pathway && (
                                <span className="rounded-full bg-[#EEF1F3] px-2.5 py-[3px] text-xs font-bold text-[#3E5466]">
                                    {jobPost.pathway === 'landbased'
                                        ? 'Landbased'
                                        : 'Seabased'}
                                </span>
                            )}
                        </>
                    }
                    meta={
                        <>
                            {agencyUrl && jobPost.agency && (
                                <PageHeaderMeta icon={Building2}>
                                    <Link
                                        href={agencyUrl(jobPost.agency.id)}
                                        className="font-semibold text-[#1F6F66]! hover:text-[#102A43]!"
                                    >
                                        {jobPost.agency.name}
                                    </Link>
                                    {jobPost.agency.suspended && ' (suspended)'}
                                </PageHeaderMeta>
                            )}
                            {jobPost.job_order_number && (
                                <PageHeaderMeta icon={ClipboardList}>
                                    {jobPost.job_order_number}
                                </PageHeaderMeta>
                            )}
                            <PageHeaderMeta icon={MapPin}>
                                {jobPost.work_location}
                            </PageHeaderMeta>
                            <PageHeaderMeta icon={CalendarClock}>
                                Posted {dateLong(jobPost.created_at)}
                                {jobPost.poster
                                    ? ` by ${jobPost.poster.name}`
                                    : ''}
                            </PageHeaderMeta>
                        </>
                    }
                    actions={
                        <>
                            {isOpen && (
                                <Button
                                    type="button"
                                    variant="secondary"
                                    size="md"
                                    loading={previewLoading}
                                    onClick={openPreview}
                                    data-testid="button-preview-job"
                                >
                                    <Eye
                                        className="size-4"
                                        strokeWidth={2}
                                        aria-hidden="true"
                                    />
                                    Preview
                                </Button>
                            )}
                            {showActions && !isArchived && (
                                <Button asChild variant="secondary" size="md">
                                    <Link href={editUrl}>
                                        <Pencil
                                            className="size-4"
                                            strokeWidth={2}
                                            aria-hidden="true"
                                        />
                                        Edit job
                                    </Link>
                                </Button>
                            )}
                            {showActions && menu}
                        </>
                    }
                />

                <KpiGrid>
                    <KpiCard
                        label="Vacancies"
                        value={jobPost.vacant_positions}
                        caption={`${endorsed} endorsed so far`}
                        icon={Target}
                        tone="teal"
                    />
                    <KpiCard
                        label="Applicants"
                        value={applicants.length}
                        caption={`${forInterview} for interview · ${shortlisted} shortlisted`}
                        icon={Users}
                        tone="purple"
                    />
                    <KpiCard
                        label={closedLabel}
                        value={
                            jobPost.closing_date
                                ? dateShort(jobPost.closing_date)
                                : 'Open'
                        }
                        caption={
                            isOpen
                                ? 'Taking applications'
                                : 'No new applications'
                        }
                        icon={CalendarClock}
                        tone="amber"
                    />
                    <KpiCard
                        label="Salary"
                        value={salary.amount}
                        caption={salary.period ? 'Per month' : ''}
                        icon={Banknote}
                        tone="green"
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
                                {jobPost.job_description && (
                                    <FormattedText
                                        value={jobPost.job_description}
                                        className="text-[15px] leading-[1.65] text-[#17334B]"
                                    />
                                )}
                                <div className="grid grid-cols-[repeat(auto-fit,minmax(190px,1fr))] gap-2.5">
                                    <DetailFact
                                        icon={
                                            <Layers
                                                className="size-[17px]"
                                                strokeWidth={1.8}
                                            />
                                        }
                                        label="Category"
                                        value={
                                            [
                                                jobPost.category,
                                                jobPost.subcategory,
                                            ]
                                                .filter(Boolean)
                                                .join(' · ') || '—'
                                        }
                                    />
                                    <DetailFact
                                        icon={
                                            <FileText
                                                className="size-[17px]"
                                                strokeWidth={1.8}
                                            />
                                        }
                                        label="Contract"
                                        value={
                                            CONTRACT_LABELS[
                                                jobPost.contract_type
                                            ] ?? jobPost.contract_type
                                        }
                                    />
                                    <DetailFact
                                        icon={
                                            <ClipboardList
                                                className="size-[17px]"
                                                strokeWidth={1.8}
                                            />
                                        }
                                        label="Recruitment"
                                        value={
                                            jobPost.recruitment_type ===
                                            'joborder'
                                                ? 'Job order'
                                                : 'Manpooling'
                                        }
                                    />
                                    <DetailFact
                                        icon={
                                            <History
                                                className="size-[17px]"
                                                strokeWidth={1.8}
                                            />
                                        }
                                        label="Experience"
                                        value={experience}
                                    />
                                    <DetailFact
                                        icon={
                                            <GraduationCap
                                                className="size-[17px]"
                                                strokeWidth={1.8}
                                            />
                                        }
                                        label="Education"
                                        value={
                                            jobPost.education_level
                                                ? EDUCATION_LABELS[
                                                      jobPost.education_level
                                                  ]
                                                : 'Not required'
                                        }
                                    />
                                    <DetailFact
                                        icon={
                                            <Languages
                                                className="size-[17px]"
                                                strokeWidth={1.8}
                                            />
                                        }
                                        label="Languages"
                                        value={languages}
                                    />
                                    <DetailFact
                                        icon={
                                            <User
                                                className="size-[17px]"
                                                strokeWidth={1.8}
                                            />
                                        }
                                        label="Gender"
                                        value={
                                            GENDER_LABELS[
                                                jobPost.gender_requirement
                                            ]
                                        }
                                    />
                                    <DetailFact
                                        icon={
                                            <Banknote
                                                className="size-[17px]"
                                                strokeWidth={1.8}
                                            />
                                        }
                                        label="Salary"
                                        value={salaryText}
                                    />
                                </div>
                            </div>
                        </DetailCard>

                        <DetailCard
                            title="Applicants"
                            icon={
                                <Users
                                    className="size-[18px] text-[#1F6F66]"
                                    strokeWidth={1.8}
                                    aria-hidden="true"
                                />
                            }
                            className="overflow-hidden"
                            aside={
                                <Link
                                    href={applicationsUrl(
                                        jobPost.job_order_number ?? title,
                                    )}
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
                                    aria-label={`${jobPost.vacant_positions} vacancies: ${endorsed} endorsed, ${forInterview} for interview, ${shortlisted} shortlisted, ${stillOpen} still open`}
                                    className="flex h-3 flex-[1_1_240px] gap-[3px] overflow-hidden rounded"
                                >
                                    {progress
                                        .filter(([, n]) => n > 0)
                                        .map(([label, n, color]) => (
                                            <span
                                                key={label}
                                                style={{
                                                    flex: n,
                                                    background: color,
                                                }}
                                            />
                                        ))}
                                    {stillOpen > 0 && (
                                        <span
                                            className="bg-[#E3E9EC]"
                                            style={{ flex: stillOpen }}
                                        />
                                    )}
                                </div>
                                <span className="flex flex-wrap gap-3.5 text-[13px] text-[#3E5466]">
                                    {progress
                                        .filter(([, n]) => n > 0)
                                        .map(([label, n, color]) => (
                                            <span
                                                key={label}
                                                className="inline-flex items-center gap-1.5"
                                            >
                                                <span
                                                    className="size-2.5 rounded-[3px]"
                                                    style={{
                                                        background: color,
                                                    }}
                                                />
                                                {label}{' '}
                                                <b className="text-[#102A43]">
                                                    {n}
                                                </b>
                                            </span>
                                        ))}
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
                                            <th scope="col" className="w-[36%]">
                                                Applicant
                                            </th>
                                            <th scope="col" className="w-[18%]">
                                                Applied on
                                            </th>
                                            <th scope="col" className="w-[18%]">
                                                Stage
                                            </th>
                                            <th scope="col" className="w-[16%]">
                                                Interview
                                            </th>
                                            <th
                                                scope="col"
                                                className="w-[12%] text-right!"
                                            >
                                                Action
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {applicants.map((a) => (
                                            <tr key={a.id}>
                                                <th scope="row">
                                                    <div className="flex items-center gap-2.5">
                                                        <span
                                                            aria-hidden="true"
                                                            className="flex size-[34px] shrink-0 items-center justify-center rounded-full bg-[#D9EEEB] text-xs font-bold text-[#1F6F66]"
                                                        >
                                                            {initials(a.name)}
                                                        </span>
                                                        <Link
                                                            href={applicationPage(
                                                                a.id,
                                                            )}
                                                            className="font-semibold text-[#102A43]! hover:text-[#1F6F66]!"
                                                        >
                                                            {a.name}
                                                        </Link>
                                                    </div>
                                                </th>
                                                <td>
                                                    {dateLong(a.submitted_at)}
                                                </td>
                                                <td>
                                                    <span
                                                        className={cn(
                                                            'rounded-[5px] px-2.5 py-[3px] text-xs font-semibold whitespace-nowrap',
                                                            STAGE_PILL[a.stage],
                                                        )}
                                                    >
                                                        {a.stage}
                                                    </span>
                                                </td>
                                                <td>
                                                    {a.interview_at ? (
                                                        dateTime(a.interview_at)
                                                    ) : (
                                                        <span className="text-[#5D7180]">
                                                            Not booked
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="text-right">
                                                    <Link
                                                        href={applicationPage(
                                                            a.id,
                                                        )}
                                                        className="font-semibold text-[#1F6F66]! hover:text-[#102A43]!"
                                                    >
                                                        View
                                                    </Link>
                                                </td>
                                            </tr>
                                        ))}
                                        {applicants.length === 0 && (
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
                        </DetailCard>
                    </div>

                    <aside className="flex min-w-0 flex-[1_1_320px] flex-col gap-5">
                        <DetailCard
                            title="Posting window"
                            aside={
                                <span
                                    className="rounded-full px-2.5 py-[3px] text-xs font-bold"
                                    style={{
                                        background: statusPill.bg,
                                        color: statusPill.ink,
                                    }}
                                >
                                    {statusPill.label}
                                </span>
                            }
                        >
                            <div className="flex flex-col gap-2.5 px-5 pt-[18px] pb-5">
                                <div
                                    role="img"
                                    aria-label={`Posted ${dateShort(jobPost.created_at)}${jobPost.closing_date ? `, ${closedLabel.toLowerCase()} ${dateShort(jobPost.closing_date)}` : ''}`}
                                    className="relative h-2.5 rounded-[5px] bg-[#E3E9EC]"
                                >
                                    <span
                                        className="absolute inset-y-0 left-0 rounded-[5px]"
                                        style={{
                                            width: `${isOpen ? windowPct : 100}%`,
                                            background: isOpen
                                                ? '#379F9A'
                                                : '#9AA8B3',
                                        }}
                                    />
                                </div>
                                <div className="flex justify-between text-[13px] text-[#5D7180]">
                                    <span>
                                        <b className="block text-[#17334B]">
                                            {dateShort(jobPost.created_at)}
                                        </b>
                                        Posted
                                    </span>
                                    <span className="text-right">
                                        <b className="block text-[#17334B]">
                                            {jobPost.closing_date
                                                ? dateShort(
                                                      jobPost.closing_date,
                                                  )
                                                : 'No date'}
                                        </b>
                                        {closedLabel}
                                    </span>
                                </div>
                                <p className="mt-1 text-[13px] text-[#5D7180]">
                                    {isOpen
                                        ? 'Applicants can apply until the closing date.'
                                        : 'Applicants already in the pipeline can still move through the stages.'}
                                </p>
                            </div>
                        </DetailCard>

                        <DetailCard title="Contact on the post">
                            <div className="px-5 pt-4 pb-5">
                                <dl className="grid grid-cols-[110px_1fr] gap-x-3 gap-y-2.5 text-sm [&_dd]:min-w-0 [&_dd]:break-words [&_dd]:text-[#17334B] [&_dt]:text-[#5D7180]">
                                    <dt>Contact</dt>
                                    <dd>
                                        {jobPost.contact_person_name ?? (
                                            <span className="text-[#5D7180]">
                                                Not given
                                            </span>
                                        )}
                                    </dd>
                                    <dt>Email</dt>
                                    <dd>
                                        {jobPost.contact_email ? (
                                            <a
                                                href={`mailto:${jobPost.contact_email}`}
                                                className="text-[#102A43]! underline! hover:text-[#1F6F66]!"
                                            >
                                                {jobPost.contact_email}
                                            </a>
                                        ) : (
                                            <span className="text-[#5D7180]">
                                                Not given
                                            </span>
                                        )}
                                    </dd>
                                    <dt>Phone</dt>
                                    <dd>
                                        {jobPost.contact_phone ?? (
                                            <span className="text-[#5D7180]">
                                                Not given
                                            </span>
                                        )}
                                    </dd>
                                    <dt>Posted by</dt>
                                    <dd>
                                        {jobPost.poster?.name ?? '—'}
                                        {jobPost.poster && (
                                            <>
                                                <br />
                                                <span className="text-xs text-[#5D7180]">
                                                    {jobPost.poster.email}
                                                </span>
                                            </>
                                        )}
                                    </dd>
                                </dl>
                            </div>
                        </DetailCard>

                        <DetailCard title="Activity">
                            <ol className="px-5 pt-1.5 pb-3.5 text-sm">
                                {events.map((e, i) => (
                                    <li
                                        key={i}
                                        className="grid grid-cols-[64px_1fr] gap-3 border-b border-[#EEF2F4] py-2.5 last:border-b-0"
                                    >
                                        <span className="text-xs leading-[1.4] text-[#5D7180]">
                                            {dateShort(e.date)}
                                        </span>
                                        <span>
                                            <b className="font-semibold">
                                                {e.title}
                                            </b>
                                            {e.note && (
                                                <>
                                                    <br />
                                                    <span className="text-[13px] text-[#5D7180]">
                                                        {e.note}
                                                    </span>
                                                </>
                                            )}
                                        </span>
                                    </li>
                                ))}
                            </ol>
                        </DetailCard>

                        {showActions && !isArchived && (
                            <DetailCard title="Manage post">
                                <div className="flex flex-col px-5 pt-1.5 pb-3.5 text-sm">
                                    <div className="flex items-center gap-3 border-b border-[#EEF2F4] py-2.5">
                                        <span className="min-w-0 flex-1">
                                            <b className="font-semibold">
                                                {isOpen
                                                    ? 'Close job'
                                                    : 'Repost job'}
                                            </b>
                                            <br />
                                            <span className="text-[13px] text-[#5D7180]">
                                                {isOpen
                                                    ? 'Stops new applications now.'
                                                    : jobPost.display_status ===
                                                        'closed'
                                                      ? 'Opens it again for applications.'
                                                      : 'Opens it again with a new closing date.'}
                                            </span>
                                        </span>
                                        <Button
                                            variant="secondary"
                                            size="md"
                                            type="button"
                                            onClick={() =>
                                                onStatusChange(
                                                    isOpen ? 'close' : 'reopen',
                                                )
                                            }
                                        >
                                            {isOpen ? 'Close' : 'Repost'}
                                        </Button>
                                    </div>
                                    <div className="flex items-center gap-3 pt-2.5">
                                        <span className="min-w-0 flex-1">
                                            <b className="font-semibold">
                                                Archive job post
                                            </b>
                                            <br />
                                            <span className="text-[13px] text-[#5D7180]">
                                                Hides it from your Jobs list. It
                                                can be restored.
                                            </span>
                                        </span>
                                        <Button
                                            variant="secondary"
                                            size="md"
                                            type="button"
                                            onClick={() =>
                                                onStatusChange('archive')
                                            }
                                        >
                                            Archive
                                        </Button>
                                    </div>
                                </div>
                            </DetailCard>
                        )}
                        {showActions && isArchived && (
                            <DetailCard title="Manage post">
                                <div className="flex items-center gap-3 px-5 py-3.5 text-sm">
                                    <span className="min-w-0 flex-1">
                                        <b className="font-semibold">
                                            Restore job post
                                        </b>
                                        <br />
                                        <span className="text-[13px] text-[#5D7180]">
                                            Shows it again where it was listed.
                                        </span>
                                    </span>
                                    <Button
                                        variant="secondary"
                                        size="md"
                                        type="button"
                                        onClick={() =>
                                            onStatusChange('restore')
                                        }
                                    >
                                        Restore
                                    </Button>
                                </div>
                            </DetailCard>
                        )}
                    </aside>
                </div>
            </DashboardPage>
            {preview && (
                <JobPostPreviewDialog
                    open={previewOpen}
                    onOpenChange={setPreviewOpen}
                    job={buildJobPostPreview(
                        fromJobPostPayload(preview.jobPost, preview.categories),
                        preview,
                    )}
                    duplicates={[]}
                />
            )}
        </>
    );
}
