import { Head, Link, router, setLayoutProps } from '@inertiajs/react';
import {
    Archive,
    ArchiveRestore,
    Award,
    Briefcase,
    Banknote,
    BriefcaseBusiness,
    CalendarCheck,
    CalendarClock,
    CalendarDays,
    ChevronRight,
    Clock,
    Contact,
    FileText,
    GraduationCap,
    MapPin,
    Pencil,
    Target,
    Users,
    Zap,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { StatusPillTone } from '@/components/dashboard/badges';
import { StatusPill } from '@/components/dashboard/badges';
import { DashboardEmptyState } from '@/components/dashboard/empty-state';
import { KpiCard, KpiGrid } from '@/components/system/system-kpi-card';
import { DashboardPage } from '@/components/dashboard/page';
import { ConfirmDialog } from '@/components/system/confirm-dialog';
import { DetailCard, DetailFact } from '@/components/dashboard/detail-card';
import { SystemTabs } from '@/components/system/system-tabs';
import {
    SystemRowMenu,
    type SystemRowAction,
} from '@/components/system/system-row-menu';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { todayIso } from '@/data/system/selectors';
import {
    commitSystemChange,
    updateSystemState,
    useSystemState,
} from '@/data/system/store';
import {
    APPLICATION_STAGE_LABELS,
    AVAILABILITY_LABELS,
    DOCUMENT_TYPE_LABELS,
    SKILL_LEVEL_LABELS,
    type ApplicationStage,
    type SkillLevel,
} from '@/data/system/types';
import * as system from '@/routes/dashboard/system';
import { show as jobPostShow } from '@/routes/dashboard/system/job-posts';
import { cn } from '@/lib/utils';
import {
    PageHeaderMeta,
    PageHeaderTile,
} from '@/components/dashboard/page-header';
import { PageHeader } from '@/components/dashboard/page-header';
import { ApplicantEditSheet } from '@/components/system/applicant-edit-sheet';
import { plural } from '@/lib/format';
import { offerUndo } from '@/data/system/helpers';

/**
 * One Applicant, in full (§9.1–§9.3).
 *
 * The record view a superadmin opens from the list: who the candidate is,
 * what they have worked through, what they hold, and where their
 * applications stand. The sections exist because these questions have
 * different answers — the resume sections a superadmin only reads, while
 * the profile fields can be amended in place with an audit trail.
 *
 * A refresh loses the in-memory store, so an id that no longer resolves
 * gets a real "not found" rather than an empty page.
 */

const TABS = [
    { id: 'overview', label: 'Overview' },
    { id: 'history', label: 'Experience / Education' },
    { id: 'skills', label: 'Skills and certifications' },
    { id: 'documents', label: 'Documents' },
    { id: 'applications', label: 'Applications' },
] as const;

type TabId = (typeof TABS)[number]['id'];

/** The confirm dialog renders from whichever verb is in flight. */
type PendingAction = 'archive' | 'restore';

type ApplicantShowProps = {
    applicantId: string;
};

const STAGE_TONE: Record<ApplicationStage, StatusPillTone> = {
    applied: 'info',
    reviewed: 'teal',
    interview: 'warning',
    hired: 'success',
    pending: 'neutral',
};

const SKILL_TONE: Record<SkillLevel, StatusPillTone> = {
    beginner: 'neutral',
    intermediate: 'info',
    advanced: 'teal',
    expert: 'navy',
};

const dateFormat = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
});

const numberFormat = new Intl.NumberFormat('en-US');

/** Formats an ISO date or timestamp as "Dec 31, 2026" without a TZ shift. */
function formatDate(value: string): string {
    return dateFormat.format(
        new Date(value.length === 10 ? `${value}T00:00:00Z` : value),
    );
}

function formatBytes(bytes: number): string {
    return bytes >= 1_048_576
        ? `${(bytes / 1_048_576).toFixed(1)} MB`
        : `${Math.round(bytes / 1024)} KB`;
}

/**
 * Total credited experience in years. A role with no end date counts up to
 * today, and overlapping roles are not de-duplicated — this is a reading
 * aid, not payroll.
 */
function experienceYears(
    entries: { startedOn: string; endedOn: string | null }[],
): number {
    const now = Date.parse(`${todayIso()}T00:00:00Z`);

    const totalMonths = entries.reduce((sum, entry) => {
        const start = Date.parse(`${entry.startedOn}T00:00:00Z`);
        const end =
            entry.endedOn === null
                ? now
                : Date.parse(`${entry.endedOn}T00:00:00Z`);

        return sum + Math.max(0, (end - start) / 2_629_800_000);
    }, 0);

    return Math.round((totalMonths / 12) * 10) / 10;
}

/** Section switcher — shared console tab strip. */
function SectionTabs({
    value,
    onChange,
}: {
    value: TabId;
    onChange: (next: TabId) => void;
}) {
    return (
        <SystemTabs
            tabs={TABS}
            value={value}
            onChange={(next) => onChange(next as TabId)}
            ariaLabel="Applicant sections"
            testIdPrefix="applicant"
            data-testid="applicant-tabs"
        />
    );
}

/**
 * Edit sheet for one applicant, with dirty tracking, inline errors and a
 * locked email. Mounted only while open and keyed by user id, so the form
 * hook always starts from the record's current values.
 */

export default function SystemApplicantShow({
    applicantId,
}: ApplicantShowProps) {
    const state = useSystemState();
    const [tab, setTab] = useState<TabId>('overview');
    const [editOpen, setEditOpen] = useState(false);
    const [pending, setPending] = useState<PendingAction | null>(null);

    const record = state.applicantProfiles.find(
        (profile) => String(profile.userId) === String(applicantId),
    );

    const account = record
        ? (state.accounts.find((entry) => entry.id === record.userId) ?? null)
        : null;

    const experiences = useMemo(
        () =>
            record
                ? state.applicantExperiences
                      .filter(
                          (entry) => entry.applicantUserId === record.userId,
                      )
                      .sort((a, b) => a.sortOrder - b.sortOrder)
                : [],
        [state, record],
    );

    const education = useMemo(
        () =>
            record
                ? state.applicantEducation
                      .filter(
                          (entry) => entry.applicantUserId === record.userId,
                      )
                      .sort((a, b) => a.sortOrder - b.sortOrder)
                : [],
        [state, record],
    );

    const skills = useMemo(
        () =>
            record
                ? state.applicantSkills
                      .filter(
                          (entry) => entry.applicantUserId === record.userId,
                      )
                      .sort((a, b) => a.sortOrder - b.sortOrder)
                : [],
        [state, record],
    );

    const certifications = useMemo(
        () =>
            record
                ? state.applicantCertifications
                      .filter(
                          (entry) => entry.applicantUserId === record.userId,
                      )
                      .sort((a, b) => a.sortOrder - b.sortOrder)
                : [],
        [state, record],
    );

    const documents = useMemo(
        () =>
            record
                ? state.applicantDocuments.filter(
                      (entry) => entry.applicantUserId === record.userId,
                  )
                : [],
        [state, record],
    );

    const activeDocuments = useMemo(
        () => documents.filter((document) => document.deletedAt === null),
        [documents],
    );

    const applications = useMemo(
        () =>
            record
                ? state.applications
                      .filter(
                          (application) =>
                              application.applicantUserId === record.userId,
                      )
                      .sort((a, b) =>
                          b.submittedAt.localeCompare(a.submittedAt),
                      )
                : [],
        [state, record],
    );

    const completeness = useMemo(() => {
        if (!record) {
            return { filled: 0, total: 10, percent: 0 };
        }

        const checks = [
            record.headline !== null,
            record.phoneNumber !== null,
            record.currentLocation !== null,
            record.professionalSummary !== null,
            record.availability !== null,
            record.preferredPathway !== null,
            experiences.length > 0,
            education.length > 0,
            skills.length > 0,
            activeDocuments.length > 0,
        ];

        const filled = checks.filter(Boolean).length;

        return {
            filled,
            total: checks.length,
            percent: Math.round((filled / checks.length) * 100),
        };
    }, [record, experiences, education, skills, activeDocuments]);

    /**
     * The name only exists client-side, so the trail is set here rather
     * than on the static `layout`, which cannot know it. Runs before the
     * not-found branch so a stale link still reports where it came from.
     */
    setLayoutProps({
        breadcrumbs: [
            { title: 'Applicants', href: system.applicants() },
            {
                title: account?.name ?? 'Applicant not found',
                href: '#',
            },
        ],
    });

    if (!record || !account) {
        return (
            <>
                <Head title="Applicant" />
                <DashboardPage>
                    <PageHeader title="Applicant not found" />
                    <DashboardEmptyState
                        icon={Users}
                        title="That applicant is no longer in the console"
                        message="Demo data resets whenever the page reloads, so a link opened later will not resolve."
                        onReset={() => router.get(system.applicants().url)}
                        resetLabel="Back to applicants"
                    />
                </DashboardPage>
            </>
        );
    }

    const archived = account.deletedAt !== null;
    const latestApplication = applications[0];
    const latestSalary = latestApplication?.expectedMonthlySalary ?? null;
    const latestPost = state.jobPosts.find(
        (entry) => entry.id === latestApplication?.jobPostId,
    );
    const latestAgency = state.agencies.find(
        (entry) => entry.id === latestPost?.agencyId,
    );

    function mutateArchive(verb: 'archive' | 'restore') {
        // Re-checked here: narrowing from the branch above does not reach
        // into nested function declarations (the same guard agencies use).
        if (!record || !account) {
            return;
        }

        const stamp = new Date().toISOString();

        commitSystemChange({
            action: verb,
            subjectType: 'applicant',
            subjectId: account.id,
            subjectLabel: account.name,
            changes: [
                {
                    field: 'Archived',
                    from: verb === 'archive' ? false : true,
                    to: verb === 'archive' ? true : false,
                },
            ],
            apply: (current) => ({
                ...current,
                accounts: current.accounts.map((entry) =>
                    entry.id === account.id
                        ? {
                              ...entry,
                              deletedAt: verb === 'archive' ? stamp : null,
                          }
                        : entry,
                ),
            }),
        });

        offerUndo(
            verb === 'archive'
                ? `“${account.name}” archived.`
                : `“${account.name}” restored.`,
            () => {
                updateSystemState((current) => ({
                    ...current,
                    accounts: current.accounts.map((entry) =>
                        entry.id === account.id
                            ? { ...entry, deletedAt: account.deletedAt }
                            : entry,
                    ),
                }));
            },
        );
    }

    function confirmPending() {
        if (!pending) {
            return;
        }

        mutateArchive(pending);
        setPending(null);
    }

    function pendingCopy() {
        const apps = applications.length;
        const docs = activeDocuments.length;

        if (pending === 'archive') {
            return {
                title: 'Archive this applicant?',
                description: `“${account?.name ?? 'This applicant'}” disappears from the applicant directory straight away.`,
                consequences: [
                    plural(apps, 'application') +
                        (apps === 1
                            ? ' stays attached to its job post and keeps the stage it already has.'
                            : ' stay attached to their job posts and keep the stage they already have.'),
                    `${docs} documents stay on file while they are archived.`,
                    `${experiences.length} experience ${experiences.length === 1 ? 'entry' : 'entries'} and ${certifications.length} certifications stay attached to the profile.`,
                    'Restore them at any time.',
                ],
                confirmLabel: 'Archive',
                destructive: true,
                testId: 'confirm-applicant-archive',
            };
        }

        return {
            title: 'Restore this applicant?',
            description: `“${account?.name ?? 'This applicant'}” returns to the applicant directory and every picker.`,
            consequences: [
                plural(apps, 'application') +
                    (apps === 1
                        ? ' needs no change of its own.'
                        : ' need no change of their own.'),
                `Their ${docs} documents become visible again.`,
            ],
            confirmLabel: 'Restore',
            destructive: false,
            testId: 'confirm-applicant-restore',
        };
    }

    const menuActions: SystemRowAction[] = archived
        ? [
              {
                  label: 'Restore applicant',
                  icon: ArchiveRestore,
                  testId: 'menu-restore-applicant',
                  onSelect: () => setPending('restore'),
              },
          ]
        : [
              {
                  label: 'Archive applicant',
                  icon: Archive,
                  testId: 'menu-archive-applicant',
                  onSelect: () => setPending('archive'),
              },
          ];

    const copy = pendingCopy();

    return (
        <>
            <Head title={account.name} />

            <DashboardPage>
                <PageHeader
                    data-testid="header-applicant"
                    leading={
                        <PageHeaderTile round>
                            {account.name
                                .split(/\s+/)
                                .filter(Boolean)
                                .slice(0, 2)
                                .map((word) => word[0])
                                .join('')
                                .toUpperCase()}
                        </PageHeaderTile>
                    }
                    title={account.name}
                    badges={
                        <>
                            <StatusPill
                                tone={archived ? 'neutral' : 'success'}
                                dot
                                data-testid="status-applicant"
                            >
                                {archived ? 'Archived' : 'Active'}
                            </StatusPill>
                        </>
                    }
                    subtitle={record.headline ?? 'No headline yet'}
                    meta={
                        <>
                            {record.currentLocation && (
                                <PageHeaderMeta icon={MapPin}>
                                    {record.currentLocation}
                                </PageHeaderMeta>
                            )}
                            <PageHeaderMeta icon={CalendarDays}>
                                Joined {formatDate(account.createdAt)}
                            </PageHeaderMeta>
                            <PageHeaderMeta icon={Clock}>
                                {account.lastActiveAt === null
                                    ? 'Not active yet'
                                    : `Last active ${formatDate(account.lastActiveAt)}`}
                            </PageHeaderMeta>
                        </>
                    }
                    actions={
                        <>
                            <Button
                                variant="secondary"
                                size="md"
                                type="button"
                                onClick={() => setEditOpen(true)}
                                data-testid="button-applicant-edit"
                            >
                                <Pencil
                                    className="size-4"
                                    strokeWidth={2}
                                    aria-hidden="true"
                                />
                                Edit applicant
                            </Button>
                            <SystemRowMenu
                                actions={menuActions}
                                label={`More actions for ${account.name}`}
                                triggerClassName="size-11 rounded-md border border-[#DBE3E5] bg-white text-[#102A43]"
                            />
                        </>
                    }
                />

                <KpiGrid>
                    <KpiCard
                        label="Profile completeness"
                        value={`${completeness.percent}%`}
                        caption={`${completeness.filled} of ${completeness.total} sections filled`}
                        icon={Target}
                        tone="teal"
                        data-testid="kpi-applicant-completeness"
                    />
                    <KpiCard
                        label="Applications"
                        value={applications.length}
                        caption={
                            latestApplication === undefined
                                ? 'None yet'
                                : `Latest stage: ${APPLICATION_STAGE_LABELS[latestApplication.stage]}`
                        }
                        icon={BriefcaseBusiness}
                        tone="blue"
                        data-testid="kpi-applicant-applications"
                    />
                    <KpiCard
                        label="Experience"
                        value={`${experienceYears(experiences)} years`}
                        caption={
                            experiences.length === 0
                                ? 'No experience entries yet'
                                : `${plural(experiences.length, 'role')} on file`
                        }
                        icon={CalendarClock}
                        tone="amber"
                        data-testid="kpi-applicant-experience"
                    />
                    <KpiCard
                        label="Documents"
                        value={activeDocuments.length}
                        caption={`${documents.length - activeDocuments.length} archived`}
                        icon={FileText}
                        tone="violet"
                        data-testid="kpi-applicant-documents"
                    />
                </KpiGrid>

                <SectionTabs value={tab} onChange={setTab} />

                {tab === 'overview' && (
                    <div
                        role="tabpanel"
                        aria-label="Overview"
                        className="flex flex-wrap items-start gap-5"
                    >
                        <div className="flex min-w-0 flex-[2_1_560px] flex-col gap-5">
                            <DetailCard
                                title="Profile"
                                icon={
                                    <Contact
                                        className="size-[18px] text-[#1F6F66]"
                                        strokeWidth={1.8}
                                        aria-hidden="true"
                                    />
                                }
                            >
                                <div className="flex flex-col gap-[18px] p-5">
                                    {record.professionalSummary && (
                                        <p className="text-[15px] leading-[1.65] whitespace-pre-line text-[#17334B]">
                                            {record.professionalSummary}
                                        </p>
                                    )}
                                    <div className="grid grid-cols-[repeat(auto-fit,minmax(190px,1fr))] gap-2.5">
                                        <DetailFact
                                            icon={
                                                <CalendarCheck
                                                    className="size-[17px]"
                                                    strokeWidth={1.8}
                                                />
                                            }
                                            label="Availability"
                                            value={
                                                record.availability === null
                                                    ? 'Not set'
                                                    : AVAILABILITY_LABELS[
                                                          record.availability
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
                                            label="Expected salary"
                                            value={
                                                latestSalary === null
                                                    ? 'Not given'
                                                    : `${numberFormat.format(latestSalary)} per month`
                                            }
                                            note={
                                                latestSalary === null
                                                    ? undefined
                                                    : 'From the latest application'
                                            }
                                        />
                                        <DetailFact
                                            icon={
                                                <MapPin
                                                    className="size-[17px]"
                                                    strokeWidth={1.8}
                                                />
                                            }
                                            label="Location"
                                            value={
                                                record.currentLocation ??
                                                'Not set'
                                            }
                                        />
                                        <DetailFact
                                            icon={
                                                <Clock
                                                    className="size-[17px]"
                                                    strokeWidth={1.8}
                                                />
                                            }
                                            label="Last active"
                                            value={
                                                account.lastActiveAt === null
                                                    ? 'Not yet'
                                                    : formatDate(
                                                          account.lastActiveAt,
                                                      )
                                            }
                                        />
                                    </div>
                                </div>
                            </DetailCard>

                            <DetailCard
                                title="Latest application"
                                icon={
                                    <BriefcaseBusiness
                                        className="size-[18px] text-[#1F6F66]"
                                        strokeWidth={1.8}
                                        aria-hidden="true"
                                    />
                                }
                                aside={
                                    <button
                                        type="button"
                                        onClick={() => setTab('applications')}
                                        className="inline-flex min-h-8 cursor-pointer items-center gap-1 text-sm! font-semibold! text-[#1F6F66] hover:text-[#102A43]"
                                    >
                                        All applications
                                        <ChevronRight
                                            className="size-4"
                                            strokeWidth={2}
                                            aria-hidden="true"
                                        />
                                    </button>
                                }
                            >
                                {latestApplication === undefined ? (
                                    <p className="px-5 py-4 text-sm text-[#5D7180]">
                                        No applications yet.
                                    </p>
                                ) : (
                                    <div className="flex flex-wrap items-center gap-3.5 px-5 py-4">
                                        <span
                                            aria-hidden="true"
                                            className="flex size-11 shrink-0 items-center justify-center rounded-[10px] bg-[#183B56] text-[#F3B344]"
                                        >
                                            <Zap
                                                className="size-5"
                                                strokeWidth={1.8}
                                            />
                                        </span>
                                        <span className="min-w-0 flex-1">
                                            <b className="block text-base font-semibold text-[#102A43]">
                                                {latestPost?.jobTitle ??
                                                    'Job post removed'}
                                            </b>
                                            <span className="text-[13px] text-[#5D7180]">
                                                {[
                                                    latestAgency?.agencyName,
                                                    latestPost?.workLocation,
                                                    `Applied ${formatDate(latestApplication.submittedAt)}`,
                                                ]
                                                    .filter(Boolean)
                                                    .join(' · ')}
                                            </span>
                                        </span>
                                        <span className="rounded-[5px] bg-[#ECE8FA] px-2.5 py-[3px] text-xs font-semibold text-[#5B45B8]">
                                            {
                                                APPLICATION_STAGE_LABELS[
                                                    latestApplication.stage
                                                ]
                                            }
                                        </span>
                                    </div>
                                )}
                            </DetailCard>
                        </div>

                        <DetailCard
                            title="Contact and account"
                            icon={
                                <Users
                                    className="size-[18px] text-[#1F6F66]"
                                    strokeWidth={1.8}
                                    aria-hidden="true"
                                />
                            }
                            className="flex-[1_1_340px]"
                        >
                            <div className="flex flex-col gap-1.5 px-5 pt-4">
                                <span className="text-sm font-semibold text-[#17334B]">
                                    Email
                                </span>
                                <span
                                    className="rounded-lg border border-dashed border-[#C9D3D8] bg-[#F4F7F8] px-3 py-2.5 font-mono text-sm font-bold break-all text-[#17334B]"
                                    data-testid="locked-applicant-email"
                                >
                                    {account.email}
                                </span>
                                <p className="text-xs leading-relaxed text-[#5D7180]">
                                    The sign-in email is verified at signup, so
                                    it cannot be edited here — the applicant
                                    changes it from their own account, and
                                    Support can re-send the verification link
                                    from Accounts.
                                </p>
                            </div>
                            <dl className="mx-5 mt-4 grid grid-cols-[140px_1fr] gap-x-3 gap-y-3 border-t border-[#EEF2F4] pt-4 pb-5 text-[15px] [&_dd]:min-w-0 [&_dd]:text-[#17334B] [&_dt]:text-[#5D7180]">
                                <dt>Phone</dt>
                                <dd>{record.phoneNumber ?? 'Not given'}</dd>
                                <dt>Applicant ID</dt>
                                <dd className="tabular-nums">
                                    {record.userId}
                                </dd>
                                <dt>Directory</dt>
                                <dd>
                                    {record.isVisibleToAgencies
                                        ? 'Visible to Agencies'
                                        : 'Hidden from Agencies'}
                                </dd>
                                <dt>Default cover letter</dt>
                                <dd>
                                    {record.defaultCoverLetter === null
                                        ? 'None saved'
                                        : 'Saved'}
                                </dd>
                                <dt>Account status</dt>
                                <dd>
                                    <StatusPill
                                        tone={archived ? 'neutral' : 'success'}
                                        dot
                                    >
                                        {archived ? 'Archived' : 'Active'}
                                    </StatusPill>
                                </dd>
                            </dl>
                        </DetailCard>
                    </div>
                )}

                {tab === 'history' && (
                    <div
                        role="tabpanel"
                        aria-label="Experience and education"
                        className="flex flex-col gap-5"
                    >
                        <Card>
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2 text-base font-semibold text-[var(--navy)]">
                                    <Briefcase
                                        className="size-4 text-[var(--slate)]"
                                        aria-hidden="true"
                                    />
                                    Experience
                                </CardTitle>
                            </CardHeader>
                            <CardContent>
                                {experiences.length === 0 ? (
                                    <DashboardEmptyState
                                        icon={Briefcase}
                                        title="No experience entries"
                                        message="Roles the applicant adds to their own profile appear here."
                                    />
                                ) : (
                                    <ul className="divide-y divide-[var(--line)]">
                                        {experiences.map((entry) => (
                                            <li
                                                key={entry.id}
                                                className="py-3"
                                                data-testid={`applicant-experience-${entry.id}`}
                                            >
                                                <div className="flex flex-wrap items-baseline justify-between gap-2">
                                                    <p className="text-sm font-medium text-[var(--navy)]">
                                                        {entry.jobRole}
                                                    </p>
                                                    <span className="text-xs text-[var(--slate)] tabular-nums">
                                                        {formatDate(
                                                            entry.startedOn,
                                                        )}{' '}
                                                        –{' '}
                                                        {entry.endedOn === null
                                                            ? 'Present'
                                                            : formatDate(
                                                                  entry.endedOn,
                                                              )}
                                                    </span>
                                                </div>
                                                <p className="text-xs text-[var(--slate)]">
                                                    {entry.companyName} ·{' '}
                                                    {entry.workLocation}
                                                </p>
                                                <p className="mt-1 text-sm text-[var(--slate)]">
                                                    {entry.responsibilities}
                                                </p>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </CardContent>
                        </Card>

                        <Card>
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2 text-base font-semibold text-[var(--navy)]">
                                    <GraduationCap
                                        className="size-4 text-[var(--slate)]"
                                        aria-hidden="true"
                                    />
                                    Education
                                </CardTitle>
                            </CardHeader>
                            <CardContent>
                                {education.length === 0 ? (
                                    <DashboardEmptyState
                                        icon={GraduationCap}
                                        title="No education entries"
                                        message="Schools the applicant adds to their own profile appear here."
                                    />
                                ) : (
                                    <ul className="divide-y divide-[var(--line)]">
                                        {education.map((entry) => (
                                            <li
                                                key={entry.id}
                                                className="flex flex-wrap items-baseline justify-between gap-2 py-3"
                                                data-testid={`applicant-education-${entry.id}`}
                                            >
                                                <div className="min-w-0">
                                                    <p className="text-sm font-medium text-[var(--navy)]">
                                                        {entry.degree}
                                                    </p>
                                                    <p className="text-xs text-[var(--slate)]">
                                                        {entry.fieldOfStudy} ·{' '}
                                                        {entry.schoolName}
                                                    </p>
                                                </div>
                                                <span className="text-xs text-[var(--slate)] tabular-nums">
                                                    {formatDate(
                                                        entry.startedOn,
                                                    )}{' '}
                                                    –{' '}
                                                    {entry.endedOn === null
                                                        ? 'Present'
                                                        : formatDate(
                                                              entry.endedOn,
                                                          )}
                                                </span>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </CardContent>
                        </Card>
                    </div>
                )}

                {tab === 'skills' && (
                    <div
                        role="tabpanel"
                        aria-label="Skills and certifications"
                        className="grid gap-5 lg:grid-cols-2"
                    >
                        <Card>
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2 text-base font-semibold text-[var(--navy)]">
                                    <Award
                                        className="size-4 text-[var(--slate)]"
                                        aria-hidden="true"
                                    />
                                    Skills
                                </CardTitle>
                            </CardHeader>
                            <CardContent>
                                {skills.length === 0 ? (
                                    <DashboardEmptyState
                                        icon={Award}
                                        title="No skills yet"
                                        message="Skills the applicant adds to their own profile appear here."
                                    />
                                ) : (
                                    <ul className="divide-y divide-[var(--line)]">
                                        {skills.map((entry) => (
                                            <li
                                                key={entry.id}
                                                className="flex flex-wrap items-center justify-between gap-3 py-3"
                                                data-testid={`applicant-skill-${entry.id}`}
                                            >
                                                <span className="min-w-0 truncate text-sm font-medium text-[var(--navy)]">
                                                    {entry.skillName}
                                                </span>
                                                <StatusPill
                                                    tone={
                                                        SKILL_TONE[
                                                            entry.skillLevel
                                                        ]
                                                    }
                                                    size="sm"
                                                >
                                                    {
                                                        SKILL_LEVEL_LABELS[
                                                            entry.skillLevel
                                                        ]
                                                    }
                                                </StatusPill>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </CardContent>
                        </Card>

                        <Card>
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2 text-base font-semibold text-[var(--navy)]">
                                    <Award
                                        className="size-4 text-[var(--slate)]"
                                        aria-hidden="true"
                                    />
                                    Certifications
                                </CardTitle>
                            </CardHeader>
                            <CardContent>
                                {certifications.length === 0 ? (
                                    <DashboardEmptyState
                                        icon={Award}
                                        title="No certifications yet"
                                        message="Credentials the applicant adds to their own profile appear here."
                                    />
                                ) : (
                                    <ul className="divide-y divide-[var(--line)]">
                                        {certifications.map((entry) => (
                                            <li
                                                key={entry.id}
                                                className="py-3"
                                                data-testid={`applicant-certification-${entry.id}`}
                                            >
                                                <p className="text-sm font-medium text-[var(--navy)]">
                                                    {entry.certificationName}
                                                </p>
                                                <p className="text-xs text-[var(--slate)]">
                                                    {entry.issuingOrganization}
                                                    {' · issued '}
                                                    {entry.issuedOn === null
                                                        ? 'date not set'
                                                        : formatDate(
                                                              entry.issuedOn,
                                                          )}
                                                    {entry.expiresOn !== null &&
                                                        ` · expires ${formatDate(entry.expiresOn)}`}
                                                </p>
                                                {entry.credentialUrl !==
                                                    null && (
                                                    <a
                                                        href={
                                                            entry.credentialUrl
                                                        }
                                                        target="_blank"
                                                        rel="noreferrer"
                                                        className="mt-1 inline-block text-xs text-[var(--teal-ink)] underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:ring-[var(--teal)]/40 focus-visible:outline-none"
                                                    >
                                                        View credential
                                                    </a>
                                                )}
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </CardContent>
                        </Card>
                    </div>
                )}

                {tab === 'documents' && (
                    <div role="tabpanel" aria-label="Documents">
                        <Card>
                            <CardHeader>
                                <CardTitle className="text-base font-semibold text-[var(--navy)]">
                                    Documents
                                </CardTitle>
                            </CardHeader>
                            <CardContent>
                                {documents.length === 0 ? (
                                    <DashboardEmptyState
                                        icon={FileText}
                                        title="No documents on file"
                                        message="Files the applicant uploads with their profile appear here."
                                    />
                                ) : (
                                    <ul className="divide-y divide-[var(--line)]">
                                        {documents.map((document) => {
                                            const docArchived =
                                                document.deletedAt !== null;

                                            return (
                                                <li
                                                    key={document.id}
                                                    className={cn(
                                                        'flex flex-wrap items-center justify-between gap-3 py-3',
                                                        docArchived &&
                                                            'opacity-70',
                                                    )}
                                                    data-testid={`applicant-document-${document.id}`}
                                                >
                                                    <div className="min-w-0">
                                                        <p className="truncate text-sm font-medium text-[var(--navy)]">
                                                            {
                                                                document.originalFileName
                                                            }
                                                        </p>
                                                        <p className="text-xs text-[var(--slate)] tabular-nums">
                                                            {formatBytes(
                                                                document.fileSizeBytes,
                                                            )}
                                                            {' · uploaded '}
                                                            {formatDate(
                                                                document.uploadedAt,
                                                            )}
                                                        </p>
                                                    </div>
                                                    <div className="flex flex-wrap items-center gap-2">
                                                        <StatusPill tone="info">
                                                            {
                                                                DOCUMENT_TYPE_LABELS[
                                                                    document
                                                                        .documentType
                                                                ]
                                                            }
                                                        </StatusPill>
                                                        {document.isPrimary && (
                                                            <StatusPill tone="teal">
                                                                Primary
                                                            </StatusPill>
                                                        )}
                                                        {docArchived && (
                                                            <StatusPill tone="neutral">
                                                                Archived
                                                            </StatusPill>
                                                        )}
                                                    </div>
                                                </li>
                                            );
                                        })}
                                    </ul>
                                )}
                            </CardContent>
                        </Card>
                    </div>
                )}

                {tab === 'applications' && (
                    <div role="tabpanel" aria-label="Applications">
                        <Card>
                            <CardHeader>
                                <CardTitle className="flex flex-wrap items-center justify-between gap-3 text-base font-semibold text-[var(--navy)]">
                                    <span>Applications</span>
                                    <Button
                                        type="button"
                                        variant="link"
                                        size="sm"
                                        asChild
                                        data-testid="link-all-applications"
                                    >
                                        <Link href={system.applications()}>
                                            View all applications
                                        </Link>
                                    </Button>
                                </CardTitle>
                            </CardHeader>
                            <CardContent>
                                {applications.length === 0 ? (
                                    <DashboardEmptyState
                                        icon={BriefcaseBusiness}
                                        title="No applications yet"
                                        message="Job posts this applicant applied to will be listed here."
                                    />
                                ) : (
                                    <ul className="divide-y divide-[var(--line)]">
                                        {applications.map((application) => {
                                            const post = state.jobPosts.find(
                                                (entry) =>
                                                    entry.id ===
                                                    application.jobPostId,
                                            );

                                            return (
                                                <li
                                                    key={application.id}
                                                    className="flex flex-wrap items-center justify-between gap-3 py-3"
                                                    data-testid={`applicant-application-${application.id}`}
                                                >
                                                    <div className="min-w-0">
                                                        <Link
                                                            href={jobPostShow({
                                                                jobPost:
                                                                    application.jobPostId,
                                                            })}
                                                            className="block truncate text-sm font-medium text-[var(--navy)] transition-colors hover:text-[var(--teal-ink)] focus-visible:ring-2 focus-visible:ring-[var(--teal)]/40 focus-visible:outline-none"
                                                        >
                                                            {post?.jobTitle ??
                                                                `Job post #${application.jobPostId}`}
                                                        </Link>
                                                        <p className="text-xs text-[var(--slate)]">
                                                            Submitted{' '}
                                                            {formatDate(
                                                                application.submittedAt,
                                                            )}
                                                            {application.expectedMonthlySalary !==
                                                                null &&
                                                                ` · ${numberFormat.format(application.expectedMonthlySalary)} per month`}
                                                        </p>
                                                    </div>
                                                    <StatusPill
                                                        tone={
                                                            STAGE_TONE[
                                                                application
                                                                    .stage
                                                            ]
                                                        }
                                                        dot
                                                    >
                                                        {
                                                            APPLICATION_STAGE_LABELS[
                                                                application
                                                                    .stage
                                                            ]
                                                        }
                                                    </StatusPill>
                                                </li>
                                            );
                                        })}
                                    </ul>
                                )}
                            </CardContent>
                        </Card>
                    </div>
                )}
            </DashboardPage>

            {editOpen && (
                <ApplicantEditSheet
                    key={`edit-applicant-${record.userId}`}
                    profile={record}
                    email={account.email}
                    subjectLabel={account.name}
                    onClose={() => setEditOpen(false)}
                />
            )}

            {pending && (
                <ConfirmDialog
                    open
                    onOpenChange={(open) => {
                        if (!open) {
                            setPending(null);
                        }
                    }}
                    title={copy.title}
                    description={copy.description}
                    consequences={copy.consequences}
                    confirmLabel={copy.confirmLabel}
                    destructive={copy.destructive}
                    data-testid={copy.testId}
                    onConfirm={confirmPending}
                />
            )}
        </>
    );
}

SystemApplicantShow.layout = {
    breadcrumbs: [
        { title: 'Applicants', href: system.applicants() },
        { title: 'Applicant details', href: '#' },
    ],
};
