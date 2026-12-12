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
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import type { StatusPillTone } from '@/components/dashboard/badges';
import { StatusPill } from '@/components/dashboard/badges';

import { DetailCard, DetailFact } from '@/components/dashboard/detail-card';
import { DashboardEmptyState } from '@/components/dashboard/empty-state';
import { FormattedText } from '@/components/formatted-text';
import { KpiCard, KpiGrid } from '@/components/system/system-kpi-card';
import { SystemPage } from '@/components/system/system-page';
import { ConfirmDialog } from '@/components/system/confirm-dialog';
import {
    EntitySheet,
    SheetSaveActions,
} from '@/components/system/entity-sheet';
import { TextAreaField, TextField } from '@/components/system/form-text-field';
import { LockedField } from '@/components/system/locked-field';
import { SystemRowMenu } from '@/components/system/system-row-menu';
import { SegmentedControl } from '@/components/ui/segmented-control';
import {
    AGENCY_STATUS_LABELS,
    DISPLAY_STATUS_LABELS,
    agencyDisplayStatus,
    jobPostDisplayStatus,
    reopeningNeedsNewDate,
    subcategoryPathway,
    todayIso,
} from '@/data/system/selectors';
import {
    commitSystemChange,
    popAuditEntry,
    updateSystemState,
    useSystemState,
} from '@/data/system/store';
import {
    APPLICATION_STAGE_LABELS,
    AVAILABILITY_LABELS,
    type ApplicationStage,
    type ContractType,
    type EducationLevel,
    type GenderRequirement,
    type JobPostRecord,
    type RecruitmentType,
} from '@/data/system/types';
import type { JobPostDisplayStatus } from '@/types/job-post';
import { formatJobPostSalary } from '@/lib/job-post-salary';
import { cn } from '@/lib/utils';
import { show as publicJob } from '@/routes/jobs';
import * as system from '@/routes/dashboard/system';
import { show as applicantShow } from '@/routes/dashboard/system/applicants';
import { show as agencyShow } from '@/routes/dashboard/system/agencies';
import {
    PageHeaderMeta,
    PageHeaderTile,
} from '@/components/dashboard/page-header';
import { SystemPageHeader } from '@/components/system/system-page-header';
import { postCategoryLabel } from '@/data/system/helpers';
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
 * applicants and agencies actually read. A refresh loses the in-memory
 * store, so an id that no longer resolves gets a real "not found" rather
 * than an empty page.
 */

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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

/** Square stage tag colours from the canvas. */
const STAGE_TAG: Record<ApplicationStage, string> = {
    applied: 'bg-[#EEF1F3] text-[#3E5466]',
    reviewed: 'bg-[#D9EEEB] text-[#1F6F66]',
    interview: 'bg-[#ECE8FA] text-[#5B45B8]',
    hired: 'bg-[#E2F3EA] text-[#1F7A4D]',
    pending: 'bg-[#FDF5E3] text-[#A86A0C]',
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

function auditValue(value: string | number | boolean | null): string {
    if (value === null || value === '') {
        return '—';
    }

    if (typeof value === 'boolean') {
        return value ? 'Yes' : 'No';
    }

    return String(value);
}

/** "Marked urgent" for a flag switched on, otherwise "<Field> updated" / the action. */
function changeTitle(
    action: string,
    change: { field: string; to: string | number | boolean | null } | undefined,
): string {
    if (change && typeof change.to === 'boolean') {
        return change.to
            ? `Marked ${change.field.toLowerCase()}`
            : `${change.field} removed`;
    }

    const titles: Record<string, string> = {
        close: 'Job post closed',
        reopen: 'Job post reopened',
        archive: 'Job post archived',
        restore: 'Job post restored',
    };

    if (titles[action]) {
        return titles[action];
    }

    return change ? `${change.field} updated` : sentence(action);
}

type PendingAction = 'close' | 'reopen' | 'archive' | 'restore';

type JobPostShowProps = {
    jobPostId: string;
};

type EditDraft = {
    jobTitle: string;
    workLocation: string;
    vacantPositions: string;
    closingDate: string;
    monthlySalaryMin: string;
    monthlySalaryMax: string;
    isUrgent: 'yes' | 'no';
    contactPersonName: string;
    contactEmail: string;
    contactPhone: string;
    jobDescription: string;
    otherRequirements: string;
    applicationInstructions: string;
};

type EditErrors = Partial<Record<keyof EditDraft, string>>;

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
function closingCountdown(post: JobPostRecord): string {
    if (post.closingDate === null) {
        return 'No closing date — never expires';
    }

    const days = daysUntil(post.closingDate);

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

function experienceLabel(post: JobPostRecord): string {
    const { minExperienceYears: min, maxExperienceYears: max } = post;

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

/**
 * Salary through the canonical formatter. The shared helper speaks the
 * API row's snake_case strings, so the record's numbers are adapted here
 * rather than the formatter being re-written.
 */
function salaryFor(post: JobPostRecord): {
    amount: string;
    period: 'mo' | null;
} {
    return formatJobPostSalary({
        salary_currency: post.salaryCurrency,
        monthly_salary_min:
            post.monthlySalaryMin === null
                ? null
                : String(post.monthlySalaryMin),
        monthly_salary_max:
            post.monthlySalaryMax === null
                ? null
                : String(post.monthlySalaryMax),
    });
}

function toDraft(post: JobPostRecord): EditDraft {
    return {
        jobTitle: post.jobTitle,
        workLocation: post.workLocation,
        vacantPositions: String(post.vacantPositions),
        closingDate: post.closingDate ?? '',
        monthlySalaryMin:
            post.monthlySalaryMin === null ? '' : String(post.monthlySalaryMin),
        monthlySalaryMax:
            post.monthlySalaryMax === null ? '' : String(post.monthlySalaryMax),
        isUrgent: post.isUrgent ? 'yes' : 'no',
        contactPersonName: post.contactPersonName ?? '',
        contactEmail: post.contactEmail ?? '',
        contactPhone: post.contactPhone ?? '',
        jobDescription: post.jobDescription,
        otherRequirements: post.otherRequirements ?? '',
        applicationInstructions: post.applicationInstructions ?? '',
    };
}

function validateDraft(draft: EditDraft): EditErrors {
    const errors: EditErrors = {};

    if (draft.jobTitle.trim() === '') {
        errors.jobTitle = 'Enter the job title.';
    }

    if (draft.workLocation.trim() === '') {
        errors.workLocation = 'Enter the work location.';
    }

    const vacancies = Number(draft.vacantPositions);

    if (
        draft.vacantPositions.trim() === '' ||
        !Number.isInteger(vacancies) ||
        vacancies < 1
    ) {
        errors.vacantPositions =
            'Enter a whole number of positions, at least 1.';
    }

    if (
        draft.closingDate.trim() !== '' &&
        !/^\d{4}-\d{2}-\d{2}$/.test(draft.closingDate.trim())
    ) {
        errors.closingDate =
            'Pick a date, or leave it empty for a post that never expires.';
    }

    const minimum =
        draft.monthlySalaryMin.trim() === ''
            ? null
            : Number(draft.monthlySalaryMin.trim());
    const maximum =
        draft.monthlySalaryMax.trim() === ''
            ? null
            : Number(draft.monthlySalaryMax.trim());

    if (minimum !== null && (!Number.isFinite(minimum) || minimum < 0)) {
        errors.monthlySalaryMin = 'Enter a number, or leave it empty.';
    }

    if (maximum !== null && (!Number.isFinite(maximum) || maximum < 0)) {
        errors.monthlySalaryMax = 'Enter a number, or leave it empty.';
    }

    if (
        minimum !== null &&
        maximum !== null &&
        Number.isFinite(minimum) &&
        Number.isFinite(maximum) &&
        maximum < minimum
    ) {
        errors.monthlySalaryMax =
            'The upper bound cannot be below the lower one.';
    }

    if (
        draft.contactEmail.trim() !== '' &&
        !EMAIL_PATTERN.test(draft.contactEmail.trim())
    ) {
        errors.contactEmail = 'Enter a valid email address, or leave it empty.';
    }

    if (draft.jobDescription.trim() === '') {
        errors.jobDescription = 'Enter the job description.';
    }

    // Rich text in this app is plain text with a hard cap (§4.1 exception 1).
    if (draft.jobDescription.length > 20_000) {
        errors.jobDescription = 'Keep the description under 20,000 characters.';
    }

    if (draft.otherRequirements.length > 20_000) {
        errors.otherRequirements = 'Keep this under 20,000 characters.';
    }

    if (draft.applicationInstructions.length > 20_000) {
        errors.applicationInstructions =
            'Keep the instructions under 20,000 characters.';
    }

    return errors;
}

/** Pairs the editable fields with their labels for the audit diff. */
const EDIT_FIELDS: { key: keyof EditDraft; label: string }[] = [
    { key: 'jobTitle', label: 'Job title' },
    { key: 'workLocation', label: 'Work location' },
    { key: 'vacantPositions', label: 'Vacant positions' },
    { key: 'closingDate', label: 'Closing date' },
    { key: 'monthlySalaryMin', label: 'Salary from' },
    { key: 'monthlySalaryMax', label: 'Salary to' },
    { key: 'isUrgent', label: 'Urgent' },
    { key: 'contactPersonName', label: 'Contact person' },
    { key: 'contactEmail', label: 'Contact email' },
    { key: 'contactPhone', label: 'Contact phone' },
    { key: 'jobDescription', label: 'Job description' },
    { key: 'otherRequirements', label: 'Other requirements' },
    { key: 'applicationInstructions', label: 'Application instructions' },
];

export default function SystemJobPostShow({ jobPostId }: JobPostShowProps) {
    const state = useSystemState();
    const [editOpen, setEditOpen] = useState(false);
    const [draft, setDraft] = useState<EditDraft | null>(null);
    const [errors, setErrors] = useState<EditErrors>({});
    const [pending, setPending] = useState<PendingAction | null>(null);
    const [newClosingDate, setNewClosingDate] = useState('');
    const [reopenError, setReopenError] = useState<string | null>(null);

    const record = state.jobPosts.find(
        (entry) => String(entry.id) === String(jobPostId),
    );

    const applications = useMemo(
        () =>
            record
                ? state.applications.filter(
                      (application) => application.jobPostId === record.id,
                  )
                : [],
        [state, record],
    );

    /**
     * The title only exists client-side, so the trail is set here rather
     * than on the static `layout`, which cannot know it. Runs before the
     * not-found branch so a stale link still reports where it came from.
     */
    setLayoutProps({
        breadcrumbs: [
            { title: 'Job posts', href: system.jobPosts() },
            {
                title: record?.jobTitle ?? 'Job post not found',
                href: '#',
            },
        ],
    });

    if (!record) {
        return (
            <>
                <Head title="Job post" />
                <SystemPage>
                    <SystemPageHeader title="Job post not found" />
                    <DashboardEmptyState
                        icon={BriefcaseBusiness}
                        title="That job post is no longer in the console"
                        message="Demo data resets whenever the page reloads, so a link opened later will not resolve."
                        onReset={() => router.get(system.jobPosts().url)}
                        resetLabel="Back to job posts"
                    />
                </SystemPage>
            </>
        );
    }

    const displayStatus = jobPostDisplayStatus(record);
    const agency = state.agencies.find((entry) => entry.id === record.agencyId);
    // The post's pathway comes from its subcategory's category; the
    // Agency's single pathway is the fallback if the lookup is missing.
    const pathway =
        subcategoryPathway(state, record.jobSubcategoryId) ??
        agency?.pathway ??
        null;
    const poster = state.accounts.find(
        (entry) => entry.id === record.postedByUserId,
    );
    const salary = salaryFor(record);
    const needsNewDateToReopen = reopeningNeedsNewDate(record);

    function openEdit() {
        if (!record) {
            return;
        }

        setDraft(toDraft(record));
        setErrors({});
        setEditOpen(true);
    }

    function update(key: keyof EditDraft, value: string) {
        setDraft((current) =>
            current ? { ...current, [key]: value } : current,
        );
        setErrors((current) =>
            current[key] === undefined
                ? current
                : { ...current, [key]: undefined },
        );
    }

    function requestAction(next: PendingAction) {
        setPending(next);
        setNewClosingDate('');
        setReopenError(null);
    }

    function saveEdit() {
        if (!draft || !record) {
            return;
        }

        const found = validateDraft(draft);

        if (Object.keys(found).length > 0) {
            setErrors(found);
            return;
        }

        const original = toDraft(record);
        const stamp = new Date().toISOString();

        /**
         * The draft holds form strings; Undo has to hand back the record's
         * own values or numeric fields would be restored as text.
         */
        const undo: Partial<JobPostRecord> = {
            jobTitle: record.jobTitle,
            workLocation: record.workLocation,
            vacantPositions: record.vacantPositions,
            closingDate: record.closingDate,
            monthlySalaryMin: record.monthlySalaryMin,
            monthlySalaryMax: record.monthlySalaryMax,
            isUrgent: record.isUrgent,
            contactPersonName: record.contactPersonName,
            contactEmail: record.contactEmail,
            contactPhone: record.contactPhone,
            jobDescription: record.jobDescription,
            otherRequirements: record.otherRequirements,
            applicationInstructions: record.applicationInstructions,
            updatedAt: record.updatedAt,
        };
        const changes = EDIT_FIELDS.filter(
            (field) => draft[field.key] !== original[field.key],
        ).map((field) => ({
            field: field.label,
            from: original[field.key],
            to: draft[field.key],
        }));

        if (changes.length === 0) {
            setEditOpen(false);
            return;
        }

        const patch: Partial<JobPostRecord> = {
            jobTitle: draft.jobTitle.trim(),
            workLocation: draft.workLocation.trim(),
            vacantPositions: Number(draft.vacantPositions.trim()),
            closingDate:
                draft.closingDate.trim() === ''
                    ? null
                    : draft.closingDate.trim(),
            monthlySalaryMin:
                draft.monthlySalaryMin.trim() === ''
                    ? null
                    : Number(draft.monthlySalaryMin.trim()),
            monthlySalaryMax:
                draft.monthlySalaryMax.trim() === ''
                    ? null
                    : Number(draft.monthlySalaryMax.trim()),
            isUrgent: draft.isUrgent === 'yes',
            contactPersonName: draft.contactPersonName.trim() || null,
            contactEmail: draft.contactEmail.trim() || null,
            contactPhone: draft.contactPhone.trim() || null,
            jobDescription: draft.jobDescription.trim(),
            otherRequirements: draft.otherRequirements.trim() || null,
            applicationInstructions:
                draft.applicationInstructions.trim() || null,
            updatedAt: stamp,
        };

        commitSystemChange({
            action: 'update',
            subjectType: 'job_post',
            subjectId: record.id,
            subjectLabel: record.jobTitle,
            changes,
            apply: (current) => ({
                ...current,
                jobPosts: current.jobPosts.map((entry) =>
                    entry.id === record.id ? { ...entry, ...patch } : entry,
                ),
            }),
        });

        toast.success(`Changes to “${record.jobTitle}” saved.`, {
            duration: 6000,
            action: {
                label: 'Undo',
                onClick: () => {
                    updateSystemState((current) => ({
                        ...current,
                        jobPosts: current.jobPosts.map((entry) =>
                            entry.id === record.id
                                ? { ...entry, ...undo }
                                : entry,
                        ),
                    }));
                    popAuditEntry();
                },
            },
        });

        setEditOpen(false);
    }

    function confirmPending() {
        if (!pending || !record) {
            return;
        }

        // §8.2: reopening a post whose closing date has passed needs a new
        // future date, or the post would come straight back as expired.
        if (pending === 'reopen' && reopeningNeedsNewDate(record)) {
            const picked = newClosingDate.trim();

            if (picked === '' || picked < todayIso()) {
                setReopenError(
                    'Pick today or a later date — the old closing date has passed.',
                );
                return;
            }

            mutateStatus('reopen', new Date().toISOString(), picked);
            setPending(null);
            setNewClosingDate('');
            setReopenError(null);
            return;
        }

        mutateStatus(pending, new Date().toISOString(), null);
        setPending(null);
    }

    function mutateStatus(
        verb: 'close' | 'reopen' | 'archive' | 'restore',
        stamp: string,
        newDate: string | null,
    ) {
        if (!record) {
            return;
        }

        let patch: Partial<JobPostRecord>;
        let original: Partial<JobPostRecord>;
        let from: string;
        let to: string;
        let pastTense: string;

        if (verb === 'close') {
            patch = { status: 'closed' };
            original = { status: record.status };
            from = 'Pending';
            to = 'Closed';
            pastTense = 'closed';
        } else if (verb === 'reopen') {
            patch =
                newDate === null
                    ? { status: 'pending' }
                    : { status: 'pending', closingDate: newDate };
            original = {
                status: record.status,
                closingDate: record.closingDate,
            };
            from = 'Closed';
            to = 'Pending';
            pastTense = 'reopened';
        } else if (verb === 'archive') {
            patch = { status: 'archived' };
            original = { status: record.status };
            from = 'Pending';
            to = 'Archived';
            pastTense = 'archived';
        } else {
            patch = { status: 'pending' };
            original = { status: record.status };
            from = 'Archived';
            to = 'Pending';
            pastTense = 'restored';
        }

        const changes: { field: string; from: string | null; to: string }[] = [
            { field: 'Status', from, to },
        ];

        if (newDate !== null) {
            changes.push({
                field: 'Closing date',
                from: record.closingDate,
                to: newDate,
            });
        }

        commitSystemChange({
            action: verb,
            subjectType: 'job_post',
            subjectId: record.id,
            subjectLabel: record.jobTitle,
            changes,
            apply: (current) => ({
                ...current,
                jobPosts: current.jobPosts.map((entry) =>
                    entry.id === record.id ? { ...entry, ...patch } : entry,
                ),
            }),
        });

        toast.success(`“${record.jobTitle}” ${pastTense}.`, {
            duration: 6000,
            action: {
                label: 'Undo',
                onClick: () => {
                    updateSystemState((current) => ({
                        ...current,
                        jobPosts: current.jobPosts.map((entry) =>
                            entry.id === record.id
                                ? { ...entry, ...original }
                                : entry,
                        ),
                    }));
                    popAuditEntry();
                },
            },
        });
    }

    function pendingCopy() {
        if (!record) {
            return {
                title: 'Confirm change',
                description: 'This job post is no longer open in the console.',
                consequences: [],
                confirmLabel: 'Confirm',
                destructive: false,
                testId: 'confirm-job-post',
            };
        }

        const dateLine =
            record.closingDate === null
                ? 'It has no closing date.'
                : `Its closing date is ${formatDate(record.closingDate)}.`;

        if (pending === 'close') {
            return {
                title: 'Close this job post?',
                description: `“${record.jobTitle}” stops accepting applications.`,
                consequences: [
                    `${applications.length} ${applications.length === 1 ? 'application stays' : 'applications stay'} attached and keep ${applications.length === 1 ? 'its stage' : 'their stages'}.`,
                    'Applicants can no longer apply, and it leaves every active search straight away.',
                    needsNewDateToReopen
                        ? 'Reopening will ask for a new closing date, because the current one is in the past.'
                        : 'You can reopen it at any time.',
                ],
                confirmLabel: 'Close',
                destructive: true,
                testId: 'confirm-job-post-close',
            };
        }

        if (pending === 'reopen') {
            return {
                title: 'Reopen this job post?',
                description: `“${record.jobTitle}” starts accepting applications again.`,
                consequences: [
                    `${applications.length} existing ${applications.length === 1 ? 'application keeps' : 'applications keep'} ${applications.length === 1 ? 'its stage' : 'their stages'} and history.`,
                    needsNewDateToReopen
                        ? `The closing date has passed, so pick a new one below — reopening without one would show the post as Expired.`
                        : `${dateLine} It comes back as Active.`,
                ],
                confirmLabel: 'Reopen',
                destructive: false,
                testId: 'confirm-job-post-reopen',
            };
        }

        if (pending === 'archive') {
            return {
                title: 'Archive this job post?',
                description: `“${record.jobTitle}” disappears from every list straight away.`,
                consequences: [
                    `${applications.length} ${applications.length === 1 ? 'application stays' : 'applications stay'} attached with ${applications.length === 1 ? 'its stage' : 'their stages'} and history.`,
                    'It accepts no new applications while it is archived.',
                    'Restoring keeps the existing closing date, so a past date brings it back as Expired until a new date is set.',
                ],
                confirmLabel: 'Archive',
                destructive: true,
                testId: 'confirm-job-post-archive',
            };
        }

        return {
            title: 'Restore this job post?',
            description: `“${record.jobTitle}” returns to every list and picker.`,
            consequences: [
                `It shows its ${record.vacantPositions} vacant ${record.vacantPositions === 1 ? 'position' : 'positions'} again and accepts applications.`,
                `${dateLine} Restore never forces a new closing date, so a past one brings it back as Expired.`,
            ],
            confirmLabel: 'Restore',
            destructive: false,
            testId: 'confirm-job-post-restore',
        };
    }

    const liveApplications = applications.filter(
        (application) => application.applicantArchivedAt === null,
    );
    const archivedApplications = applications.filter(
        (application) => application.applicantArchivedAt !== null,
    );
    const interviewCount = applications.filter(
        (application) => application.stage === 'interview',
    ).length;
    const hiredCount = applications.filter(
        (application) => application.stage === 'hired',
    ).length;
    const stillOpen = Math.max(
        0,
        record.vacantPositions - interviewCount - hiredCount,
    );
    const daysLeft =
        record.closingDate === null
            ? 0
            : Math.max(0, daysUntil(record.closingDate));
    const windowPct = (() => {
        if (record.closingDate === null) {
            return 0;
        }

        if (displayStatus !== 'active') {
            return 100;
        }

        const start = new Date(record.createdAt).getTime();
        const end = new Date(`${record.closingDate}T23:59:59`).getTime();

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
            value: postCategoryLabel(state, record).replace(' / ', ' · '),
        },
        {
            icon: FileText,
            label: 'Contract',
            value: CONTRACT_LABELS[record.contractType],
        },
        {
            icon: ClipboardList,
            label: 'Recruitment',
            value: RECRUITMENT_LABELS[record.recruitmentType],
        },
        { icon: History, label: 'Experience', value: experienceLabel(record) },
        {
            icon: GraduationCap,
            label: 'Education',
            value:
                record.educationLevel === null
                    ? 'Not required'
                    : EDUCATION_LABELS[record.educationLevel],
        },
        {
            icon: Languages,
            label: 'Languages',
            value:
                record.languages.length === 0
                    ? 'Not required'
                    : record.languages
                          .map(
                              (entry) =>
                                  `${sentence(entry.language)} (${entry.proficiency.toLowerCase()})`,
                          )
                          .join(', '),
        },
        {
            icon: UserRound,
            label: 'Gender',
            value: GENDER_LABELS[record.genderRequirement],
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
    const changeLog = [
        ...state.audit
            .filter(
                (entry) =>
                    entry.subjectType === 'job_post' &&
                    String(entry.subjectId) === String(record.id) &&
                    entry.action !== 'create',
            )
            .map((entry) => {
                const actor = state.accounts.find(
                    (account) => account.id === entry.actorUserId,
                );
                const change = entry.changes[0];

                return {
                    id: entry.id,
                    createdAt: entry.createdAt,
                    time: timeOfDay(entry.createdAt),
                    title: changeTitle(entry.action, change),
                    note: [
                        change
                            ? `${change.field}: ${auditValue(change.from)} → ${auditValue(change.to)}`
                            : '',
                        actor?.name ?? '',
                    ]
                        .filter(Boolean)
                        .join(' · '),
                };
            }),
        {
            id: 'created',
            createdAt: record.createdAt,
            time: '',
            title: 'Job post created',
            note: [poster?.name, agency?.agencyName.split(' ')[0]]
                .filter(Boolean)
                .join(' · '),
        },
    ].sort(
        (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );

    const copy = pendingCopy();

    /** Nothing to save until a field actually differs from the record. */
    const draftDirty =
        draft !== null &&
        EDIT_FIELDS.some(
            (field) => draft[field.key] !== toDraft(record)[field.key],
        );

    return (
        <>
            <Head title={record.jobTitle} />

            <SystemPage>
                <SystemPageHeader
                    leading={
                        <PageHeaderTile>
                            <Zap className="size-8" strokeWidth={1.8} />
                        </PageHeaderTile>
                    }
                    title={record.jobTitle}
                    badges={
                        <>
                            <StatusPill
                                tone={POST_TONE[displayStatus]}
                                dot
                                data-testid="status-job-post"
                            >
                                {DISPLAY_STATUS_LABELS[displayStatus]}
                            </StatusPill>
                            {record.isUrgent && (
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
                                        {agency.agencyName}
                                    </Link>
                                ) : (
                                    'Agency not found'
                                )}
                            </PageHeaderMeta>
                            <PageHeaderMeta icon={MapPin}>
                                {record.workLocation}
                            </PageHeaderMeta>
                            <PageHeaderMeta icon={CalendarClock}>
                                Posted {formatDate(record.createdAt)}
                                {poster ? ` by ${poster.name}` : ''}
                            </PageHeaderMeta>
                        </>
                    }
                    actions={
                        <>
                            {displayStatus === 'active' && (
                                <Button asChild variant="secondary" size="md">
                                    <a
                                        href={publicJob(record.id).url}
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
                            <Button
                                variant="secondary"
                                size="md"
                                type="button"
                                onClick={openEdit}
                                data-testid="button-job-post-edit"
                            >
                                <Pencil
                                    className="size-4"
                                    strokeWidth={2}
                                    aria-hidden="true"
                                />
                                Edit job post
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
                                              ...(record.status === 'closed'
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
                        value={record.vacantPositions}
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
                        value={applications.length}
                        caption={`${interviewCount} in interview · ${archivedApplications.length} archived`}
                        icon={Users}
                        tone="violet"
                        data-testid="kpi-job-post-applicants"
                    />
                    <KpiCard
                        label={displayStatus === 'active' ? 'Closes' : 'Closed'}
                        value={
                            record.closingDate === null
                                ? 'None'
                                : shortDate(record.closingDate)
                        }
                        caption={
                            displayStatus === 'active' &&
                            record.closingDate !== null
                                ? `In ${daysLeft} ${daysLeft === 1 ? 'day' : 'days'}`
                                : closingCountdown(record)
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
                                {record.jobDescription && (
                                    <FormattedText
                                        value={record.jobDescription}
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
                                <Link
                                    href={system.applications()}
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
                                    aria-label={`${record.vacantPositions} vacancies: ${interviewCount} in interview, ${stillOpen} still open`}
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
                                        {liveApplications.map((application) => {
                                            const applicant =
                                                state.accounts.find(
                                                    (account) =>
                                                        account.id ===
                                                        application.applicantUserId,
                                                );
                                            const name =
                                                applicant?.name ??
                                                `Applicant #${application.applicantUserId}`;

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
                                                                    {applicant?.email ??
                                                                        'No account on file'}
                                                                </span>
                                                            </span>
                                                        </div>
                                                    </th>
                                                    <td>
                                                        {formatDate(
                                                            application.submittedAt,
                                                        )}
                                                    </td>
                                                    <td>
                                                        <span
                                                            className={cn(
                                                                'rounded-[5px] px-2.5 py-[3px] text-xs font-semibold whitespace-nowrap',
                                                                STAGE_TAG[
                                                                    application
                                                                        .stage
                                                                ],
                                                            )}
                                                        >
                                                            {
                                                                APPLICATION_STAGE_LABELS[
                                                                    application
                                                                        .stage
                                                                ]
                                                            }
                                                        </span>
                                                    </td>
                                                    <td>
                                                        {application.availability ===
                                                        null ? (
                                                            <span className="text-[#5D7180]">
                                                                Not given
                                                            </span>
                                                        ) : (
                                                            AVAILABILITY_LABELS[
                                                                application
                                                                    .availability
                                                            ]
                                                        )}
                                                    </td>
                                                    <td className="text-right">
                                                        <Link
                                                            href={applicantShow(
                                                                {
                                                                    applicant:
                                                                        application.applicantUserId,
                                                                },
                                                            )}
                                                            className="font-semibold text-[#1F6F66]! hover:text-[#102A43]!"
                                                        >
                                                            View
                                                        </Link>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                        {liveApplications.length === 0 && (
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
                            {archivedApplications.length > 0 && (
                                <p className="border-t border-[#DBE3E5] bg-[#F9FBFB] px-5 py-3 text-[13px] text-[#5D7180]">
                                    {archivedApplications.length} more{' '}
                                    {archivedApplications.length === 1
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
                                    record.closingDate !== null
                                        ? `${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} left`
                                        : DISPLAY_STATUS_LABELS[displayStatus]}
                                </span>
                            }
                        >
                            <div className="flex flex-col gap-2.5 px-5 pt-[18px] pb-5">
                                <div
                                    role="img"
                                    aria-label={`Posted ${shortDate(record.createdAt)}${record.closingDate ? `, closes ${shortDate(record.closingDate)}` : ''}`}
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
                                            {shortDate(record.createdAt)}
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
                                            {record.closingDate
                                                ? shortDate(record.closingDate)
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
                                        {getNameInitials(agency.agencyName)}
                                    </span>
                                    <span className="min-w-0">
                                        <b className="block text-[15px] font-semibold text-[#102A43]">
                                            {agency.agencyName}
                                        </b>
                                        <span className="text-[13px] text-[#5D7180]">
                                            {agency.headquartersCity} ·{' '}
                                            {agency.pathway === 'landbased'
                                                ? 'Landbased'
                                                : 'Seabased'}{' '}
                                            ·{' '}
                                            {
                                                AGENCY_STATUS_LABELS[
                                                    agencyDisplayStatus(agency)
                                                ]
                                            }
                                        </span>
                                    </span>
                                </div>
                            )}
                            <div className="px-5 pt-4 pb-5">
                                <dl className="grid grid-cols-[110px_1fr] gap-x-3 gap-y-2.5 text-sm [&_dd]:min-w-0 [&_dd]:break-words [&_dd]:text-[#17334B] [&_dt]:text-[#5D7180]">
                                    <dt>Contact</dt>
                                    <dd>
                                        {record.contactPersonName ?? (
                                            <span className="text-[#5D7180]">
                                                Not given
                                            </span>
                                        )}
                                    </dd>
                                    <dt>Email</dt>
                                    <dd>
                                        {record.contactEmail ? (
                                            <a
                                                href={`mailto:${record.contactEmail}`}
                                                className="text-[#102A43]! underline! hover:text-[#1F6F66]!"
                                            >
                                                {record.contactEmail}
                                            </a>
                                        ) : (
                                            <span className="text-[#5D7180]">
                                                Not given
                                            </span>
                                        )}
                                    </dd>
                                    <dt>Phone</dt>
                                    <dd>
                                        {record.contactPhone ?? (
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
                                                    {record.status === 'closed'
                                                        ? 'Reopen job post'
                                                        : 'Close job post'}
                                                </b>
                                                <br />
                                                <span className="text-[13px] text-[#5D7180]">
                                                    {record.status === 'closed'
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
                                                        record.status ===
                                                            'closed'
                                                            ? 'reopen'
                                                            : 'close',
                                                    )
                                                }
                                                data-testid="button-job-post-close"
                                            >
                                                {record.status === 'closed'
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
            </SystemPage>

            {draft && (
                <EntitySheet
                    open={editOpen}
                    onOpenChange={setEditOpen}
                    title="Edit job post"
                    description="What applicants see, and when this job post stops accepting applications."
                    size="wide"
                    data-testid="sheet-job-post-edit"
                    footer={
                        <SheetSaveActions
                            onCancel={() => setEditOpen(false)}
                            onSave={saveEdit}
                            saveLabel="Save changes"
                            saveDisabled={!draftDirty}
                            data-testid="sheet-save-job-post"
                        />
                    }
                >
                    <TextField
                        id="edit-job-post-title"
                        label="Job title"
                        required
                        value={draft.jobTitle}
                        onChange={(value) => update('jobTitle', value)}
                        error={errors.jobTitle}
                        data-testid="input-edit-job-post-title"
                    />
                    <TextField
                        id="edit-job-post-location"
                        label="Work location"
                        required
                        value={draft.workLocation}
                        onChange={(value) => update('workLocation', value)}
                        error={errors.workLocation}
                        data-testid="input-edit-job-post-location"
                    />

                    <LockedField
                        label="Category"
                        value={postCategoryLabel(state, record)}
                        reason={`Locked here: a job post is filed under the ${pathway === 'seabased' ? 'Sea-based' : 'Land-based'} subcategories of its Agency, so it can only move to another category from Categories.`}
                        data-testid="locked-job-post-category"
                    />

                    <div className="grid gap-5 sm:grid-cols-2">
                        <TextField
                            id="edit-job-post-vacancies"
                            label="Vacant positions"
                            required
                            inputMode="numeric"
                            value={draft.vacantPositions}
                            onChange={(value) =>
                                update('vacantPositions', value)
                            }
                            error={errors.vacantPositions}
                            data-testid="input-edit-job-post-vacancies"
                        />
                        <TextField
                            id="edit-job-post-closing"
                            label="Closing date"
                            type="date"
                            value={draft.closingDate}
                            onChange={(value) => update('closingDate', value)}
                            error={errors.closingDate}
                            hint="Leave empty for a post that never expires."
                            data-testid="input-edit-job-post-closing"
                        />
                    </div>
                    <div className="grid gap-5 sm:grid-cols-2">
                        <TextField
                            id="edit-job-post-salary-min"
                            label="Salary from"
                            inputMode="numeric"
                            value={draft.monthlySalaryMin}
                            onChange={(value) =>
                                update('monthlySalaryMin', value)
                            }
                            error={errors.monthlySalaryMin}
                            hint={
                                record.salaryCurrency === null
                                    ? 'Monthly. Leave empty for no range.'
                                    : `Monthly, in ${record.salaryCurrency}. Leave empty for no range.`
                            }
                        />
                        <TextField
                            id="edit-job-post-salary-max"
                            label="Salary to"
                            inputMode="numeric"
                            value={draft.monthlySalaryMax}
                            onChange={(value) =>
                                update('monthlySalaryMax', value)
                            }
                            error={errors.monthlySalaryMax}
                        />
                    </div>

                    <div className="flex flex-col gap-2">
                        <span className="text-sm font-medium text-[var(--navy)]">
                            Urgent
                        </span>
                        <SegmentedControl<'yes' | 'no'>
                            value={draft.isUrgent}
                            onValueChange={(value) => {
                                setDraft((current) =>
                                    current
                                        ? { ...current, isUrgent: value }
                                        : current,
                                );
                            }}
                            options={[
                                { value: 'yes', label: 'Urgent' },
                                { value: 'no', label: 'Standard' },
                            ]}
                            aria-label="Urgent"
                            data-testid="segmented-edit-job-post-urgent"
                        />
                    </div>

                    <div className="grid gap-5 sm:grid-cols-2">
                        <TextField
                            id="edit-job-post-contact-person"
                            label="Contact person"
                            value={draft.contactPersonName}
                            onChange={(value) =>
                                update('contactPersonName', value)
                            }
                        />
                        <TextField
                            id="edit-job-post-contact-phone"
                            label="Contact phone"
                            value={draft.contactPhone}
                            onChange={(value) => update('contactPhone', value)}
                        />
                    </div>
                    <TextField
                        id="edit-job-post-contact-email"
                        label="Contact email"
                        type="email"
                        value={draft.contactEmail}
                        onChange={(value) => update('contactEmail', value)}
                        error={errors.contactEmail}
                    />
                    <TextAreaField
                        id="edit-job-post-description"
                        label="Job description"
                        required
                        value={draft.jobDescription}
                        onChange={(value) => update('jobDescription', value)}
                        error={errors.jobDescription}
                        maxLength={20_000}
                        hint="Plain text."
                        data-testid="input-edit-job-post-description"
                    />
                    <TextAreaField
                        id="edit-job-post-other"
                        label="Other requirements"
                        value={draft.otherRequirements}
                        onChange={(value) => update('otherRequirements', value)}
                        error={errors.otherRequirements}
                        maxLength={20_000}
                        hint="Plain text. Shown as additional qualifications."
                    />
                    <TextAreaField
                        id="edit-job-post-instructions"
                        label="Application instructions"
                        value={draft.applicationInstructions}
                        onChange={(value) =>
                            update('applicationInstructions', value)
                        }
                        error={errors.applicationInstructions}
                        maxLength={20_000}
                        hint="Plain text."
                    />
                </EntitySheet>
            )}

            {pending && (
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
                    data-testid={copy.testId}
                    onConfirm={confirmPending}
                >
                    {pending === 'reopen' && needsNewDateToReopen && (
                        <div className="flex flex-col gap-2">
                            <TextField
                                id="reopen-closing-date"
                                label="New closing date"
                                required
                                type="date"
                                value={newClosingDate}
                                onChange={(value) => {
                                    setNewClosingDate(value);
                                    setReopenError(null);
                                }}
                                error={reopenError}
                                hint="A past date would show the post as Expired straight away."
                                data-testid="input-reopen-closing-date"
                            />
                        </div>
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
