import { Head, Link, router } from '@inertiajs/react';
import {
    CalendarClock,
    Camera,
    CircleCheck,
    Compass,
    FileText,
    Lock,
    Mail,
    MapPin,
    Pencil,
    Phone,
    Plus,
    Trash2,
    Upload,
    X,
} from 'lucide-react';
import {
    useEffect,
    useRef,
    useState,
    type ChangeEvent,
    type DragEvent,
    type InputHTMLAttributes,
    type ReactNode,
} from 'react';
import ApplicantProfileController from '@/actions/App/Http/Controllers/ApplicantProfileController';
import { FlagPhoneField } from '@/components/ui/flag-phone-field';
import { Button } from '@/components/ui/button';
import { ApplicantScope } from '@/components/applicant/applicant-scope';
import { FieldError } from '@/components/applicant/match-blocks';
import { toast } from '@/components/ui/sonner';
import {
    Sheet,
    SheetClose,
    SheetContent,
    SheetDescription,
    SheetHeader,
    SheetTitle,
} from '@/components/ui/sheet';
import { Textarea } from '@/components/ui/textarea';
import { useApplicantProfile } from '@/contexts/applicant-profile-context';
import { AVAILABILITY_LABELS } from '@/data/system/types';
import { newEntryId, profileCompleteness } from '@/data/applicant-profile';
import { getNameInitials } from '@/lib/name-initials';
import { applications } from '@/routes';
import { index as jobsIndex } from '@/routes/jobs';
import {
    SKILL_LEVELS,
    SKILL_LEVEL_DOTS,
    type ApplicantProfile,
    type ResumeCertification,
    type ResumeDocument,
    type ResumeEducation,
    type ResumeExperience,
    type ResumeSkill,
} from '@/types/applicant-profile';

/**
 * The sections an applicant fills in, in the order they should.
 *
 * Completeness counts a section as done only when it holds at least one
 * entry, so the strength meter always points at the same thing the
 * applicant is about to read.
 */
const SECTIONS = [
    { id: 'summary', label: 'Summary', nudge: 'add a personal summary' },
    { id: 'experience', label: 'Career history', nudge: 'add a role' },
    { id: 'education', label: 'Education', nudge: 'add your education' },
    {
        id: 'certifications',
        label: 'Licences',
        nudge: 'add a licence or certificate',
    },
    { id: 'skills', label: 'Skills', nudge: 'add your skills' },
    { id: 'documents', label: 'Resumé', nudge: 'upload your resumé' },
] as const;

type SectionId = (typeof SECTIONS)[number]['id'];

function isSectionFilled(profile: ApplicantProfile, id: SectionId): boolean {
    const filled: Record<SectionId, boolean> = {
        summary: profile.summary.trim().length > 0,
        experience: profile.experiences.length > 0,
        education: profile.education.length > 0,
        certifications: profile.certifications.length > 0,
        skills: profile.skills.length > 0,
        documents: profile.documents.length > 0,
    };

    return filled[id];
}

/**
 * The applicant's profile.
 *
 * This is the page the match report and the apply wizard both read, so it
 * deliberately shows the same fields they do rather than a prettier
 * subset: an applicant should never be told to add something here that the
 * wizard will not send.
 */
export default function ProfileEditor() {
    return (
        <ApplicantScope persistProfile>
            <ProfileEditorBody />
        </ApplicantScope>
    );
}

function ProfileEditorBody() {
    const { profile } = useApplicantProfile();
    const [editingDetails, setEditingDetails] = useState(false);
    const avatar = useAvatarUpload();

    const completeness = profileCompleteness(profile);

    return (
        <>
            <Head>
                <title>
                    {`Your Profile — ${completeness}% complete | OPAP Jobs Abroad`}
                </title>
            </Head>

            {avatar.input}
            <ProfileHero
                avatar={avatar}
                onEdit={() => setEditingDetails(true)}
            />

            <section className="profile-body">
                <div className="shell">
                    <div className="profile-columns">
                        <div className="profile-main">
                            {editingDetails && (
                                <DetailsForm
                                    avatar={avatar}
                                    onDone={() => setEditingDetails(false)}
                                />
                            )}
                            <SummaryCard />
                            <ExperienceCard />
                            <EducationCard />
                            <CertificationCard />
                            <SkillsCard />
                            <DocumentsCard />
                            <CoverLetterCard />
                        </div>

                        <aside className="profile-rail">
                            <StrengthCard completeness={completeness} />

                            <div className="profile-rail-card">
                                <p className="profile-rail-title">
                                    Where this is used
                                </p>
                                <p className="profile-card-lede">
                                    The match report scores this profile against
                                    each listing, and the agency reads it when
                                    your application arrives.
                                </p>
                                <div className="profile-rail-links">
                                    <Button asChild size="sm">
                                        <a href={jobsIndex.url()}>
                                            Find a role to apply for
                                        </a>
                                    </Button>
                                    <Button
                                        asChild
                                        variant="secondary"
                                        size="sm"
                                    >
                                        <Link href={applications.url()}>
                                            See my jobs
                                        </Link>
                                    </Button>
                                </div>
                            </div>
                        </aside>
                    </div>
                </div>
            </section>
        </>
    );
}

/**
 * Someone else's profile, read-only: the dashboard's applicant page. Needs an
 * `ApplicantProfileProvider` with `readOnly`; files and the strength rail stay
 * with the applicant.
 */
export function ApplicantProfileView() {
    return (
        <>
            <ProfileHero />
            <section className="px-[clamp(16px,4vw,32px)] pt-4 pb-10">
                <div className="mx-auto grid max-w-[1104px] gap-4">
                    <SummaryCard />
                    <ExperienceCard />
                    <EducationCard />
                    <CertificationCard />
                    <SkillsCard />
                </div>
            </section>
        </>
    );
}

type AvatarUpload = ReturnType<typeof useAvatarUpload>;

/**
 * One hidden photo picker, opened from the header's camera button and from
 * the Edit details drawer.
 */
function useAvatarUpload() {
    const inputRef = useRef<HTMLInputElement>(null);
    const [busy, setBusy] = useState(false);

    const pick = (event: ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        event.target.value = '';
        if (!file) {
            return;
        }

        if (!/\.(jpe?g|png|webp)$/i.test(file.name)) {
            toast.error('Choose a JPG, PNG or WEBP photo.');

            return;
        }

        if (file.size > 2 * 1024 * 1024) {
            toast.error('Choose a photo no larger than 2 MB.');

            return;
        }

        router.post(
            ApplicantProfileController.updateAvatar.url(),
            { avatar: file },
            {
                forceFormData: true,
                preserveScroll: true,
                preserveState: true,
                onStart: () => setBusy(true),
                onFinish: () => setBusy(false),
                onError: (errors) =>
                    toast.error(
                        errors.avatar ??
                            'Your photo was not saved. Please try again.',
                    ),
            },
        );
    };

    return {
        busy,
        choose: () => inputRef.current?.click(),
        input: (
            <input
                ref={inputRef}
                type="file"
                accept=".jpg,.jpeg,.png,.webp"
                className="sr-only"
                aria-label="Upload a profile photo"
                data-testid="input-profile-avatar"
                onChange={pick}
            />
        ),
    };
}

/**
 * The section nearest the top of the screen, so the header's section links
 * can underline where the applicant is.
 */
function useActiveSection() {
    const [active, setActive] = useState<SectionId>(SECTIONS[0].id);
    // A clicked link wins over the scroll its jump causes: a short last
    // section can never reach the top, so scrolling alone would mislabel it.
    const clickedAt = useRef(0);

    useEffect(() => {
        const update = () => {
            if (Date.now() - clickedAt.current < 1000) {
                return;
            }

            const atBottom =
                window.innerHeight + window.scrollY >=
                document.documentElement.scrollHeight - 2;
            // The last section whose top has passed under the sticky header.
            let current: SectionId = SECTIONS[0].id;

            for (const { id } of SECTIONS) {
                const top = document
                    .getElementById(`profile-${id}`)
                    ?.getBoundingClientRect().top;

                if (top !== undefined && top <= 140) {
                    current = id;
                }
            }

            // Short final sections never reach the top, so the page end counts.
            setActive(atBottom ? SECTIONS[SECTIONS.length - 1].id : current);
        };

        update();
        window.addEventListener('scroll', update, { passive: true });

        return () => window.removeEventListener('scroll', update);
    }, []);

    const select = (id: SectionId) => {
        clickedAt.current = Date.now();
        setActive(id);
    };

    return [active, select] as const;
}

/** Who the applicant is, the way an agency first meets them. */
function ProfileHero({
    avatar,
    onEdit,
}: {
    avatar?: AvatarUpload;
    onEdit?: () => void;
}) {
    const { profile, replace, readOnly } = useApplicantProfile();
    const sections = readOnly
        ? SECTIONS.filter((section) => section.id !== 'documents')
        : SECTIONS;
    const [activeSection, selectSection] = useActiveSection();

    const contact = [
        { icon: MapPin, value: profile.location, label: 'Location' },
        { icon: Phone, value: profile.phone, label: 'Phone' },
        { icon: Mail, value: profile.email, label: 'Email' },
        {
            icon: CalendarClock,
            value: profile.availability
                ? `Can start: ${AVAILABILITY_LABELS[profile.availability].toLowerCase()}`
                : '',
            label: 'Availability',
        },
        {
            icon: Compass,
            value: { landbased: 'Landbased', seabased: 'Seabased', '': '' }[
                profile.pathway
            ],
            label: 'Work wanted',
        },
    ];

    return (
        <section className="px-[clamp(16px,4vw,32px)] pt-8">
            <div className="mx-auto max-w-[1104px] overflow-hidden rounded-lg border border-[#DBE3E5] bg-white shadow-[0_18px_40px_-28px_rgba(16,42,67,.35)]">
                <div className="h-24 bg-[#102A43]" />
                <div className="flex flex-col gap-[18px] px-[clamp(16px,3vw,32px)] pb-6">
                    <div className="-mt-[52px] flex flex-wrap items-end justify-between gap-4">
                        <div className="relative flex size-28 shrink-0 items-center justify-center rounded-full border-4 border-white bg-[#E6F3F1] font-serif text-[34px] font-extrabold text-[#183B56] shadow-[0_0_0_1px_#DBE3E5]">
                            {profile.avatarUrl ? (
                                <img
                                    src={profile.avatarUrl}
                                    alt=""
                                    className="size-full rounded-full object-cover"
                                />
                            ) : (
                                <span aria-hidden="true">
                                    {getNameInitials(profile.name)}
                                </span>
                            )}
                            {avatar && (
                                <button
                                    type="button"
                                    className="absolute -right-1 bottom-0 inline-flex size-[38px] items-center justify-center rounded-full border-[3px] border-white bg-[#F3B344] text-[#102A43] hover:bg-[#E5A32B] disabled:opacity-60"
                                    onClick={avatar.choose}
                                    disabled={avatar.busy}
                                    aria-busy={avatar.busy}
                                    aria-label="Change profile photo"
                                    data-testid="button-avatar-upload"
                                >
                                    <Camera size={16} aria-hidden="true" />
                                </button>
                            )}
                        </div>

                        {onEdit && (
                            <Button
                                variant="outline"
                                size="lg"
                                type="button"
                                onClick={onEdit}
                                data-testid="button-edit-profile-details"
                            >
                                <Pencil size={16} aria-hidden="true" /> Edit
                                details
                            </Button>
                        )}
                    </div>

                    <div className="flex flex-col gap-2">
                        <span className="text-[13px] font-bold text-[#1F6F66]">
                            {readOnly ? 'Visible to agencies' : 'Your profile'}
                        </span>
                        <h1 className="m-0 font-serif text-[clamp(30px,3.4vw,40px)] leading-[1.1] font-extrabold tracking-[-0.045em] text-[#102A43]">
                            {profile.name || 'Your name'}
                        </h1>
                        <p className="m-0 text-base text-[#17334B]">
                            {profile.headline ||
                                (readOnly
                                    ? 'No headline yet'
                                    : 'Add a headline agencies read first')}
                        </p>
                    </div>

                    <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
                        {contact
                            .filter(({ value }) => value.trim() !== '')
                            .map(({ icon: Icon, value, label }) => (
                                <li
                                    key={label}
                                    className="inline-flex items-center gap-2 rounded-full bg-[#F3F7F5] px-3.5 py-2 text-sm text-[#17334B]"
                                >
                                    <Icon
                                        size={16}
                                        className="text-[#379F9A]"
                                        aria-label={label}
                                    />
                                    {value}
                                </li>
                            ))}
                    </ul>

                    {!readOnly && (
                        <label className="flex cursor-pointer items-center gap-3.5 rounded-lg bg-[#F3F7F5] px-4 py-3.5 text-sm text-[#17334B]">
                            <Lock
                                size={20}
                                className="shrink-0 text-[#379F9A]"
                                aria-hidden="true"
                            />
                            <span className="flex-1">
                                <b className="text-[#102A43]">
                                    {profile.visibleToEmployers
                                        ? 'Visible to agencies.'
                                        : 'Hidden from agencies.'}
                                </b>{' '}
                                {profile.visibleToEmployers
                                    ? 'Any agency on OPAP Jobs can find and read this profile.'
                                    : 'Only agencies you apply to can see the details you send.'}
                            </span>
                            <input
                                type="checkbox"
                                role="switch"
                                className="size-[22px] shrink-0 accent-[#379F9A]"
                                checked={profile.visibleToEmployers}
                                onChange={(event) =>
                                    replace({
                                        ...profile,
                                        visibleToEmployers:
                                            event.target.checked,
                                    })
                                }
                                data-testid="checkbox-profile-visible"
                            />
                        </label>
                    )}
                </div>
                <nav
                    className="flex flex-wrap gap-1 border-t border-[#E7ECEC] px-5 text-[15px]"
                    aria-label="Profile sections"
                >
                    {sections.map((section) => (
                        <a
                            href={`#profile-${section.id}`}
                            key={section.id}
                            aria-current={
                                activeSection === section.id
                                    ? 'location'
                                    : undefined
                            }
                            onClick={() => selectSection(section.id)}
                            className={`border-b-[3px] px-3 py-3.5 ${
                                activeSection === section.id
                                    ? 'border-[#379F9A] font-bold text-[#102A43]'
                                    : 'border-transparent text-[#5D7180] hover:text-[#102A43]'
                            }`}
                        >
                            {section.label}
                        </a>
                    ))}
                </nav>
            </div>
        </section>
    );
}

function StrengthCard({ completeness }: { completeness: number }) {
    const { profile } = useApplicantProfile();

    const doneCount = SECTIONS.filter((section) =>
        isSectionFilled(profile, section.id),
    ).length;
    const next = SECTIONS.find(
        (section) => !isSectionFilled(profile, section.id),
    );

    return (
        <div className="profile-rail-card">
            <p className="profile-rail-title">Profile strength</p>
            <div className="profile-strength">
                <strong>{completeness}%</strong>
                <span>
                    {doneCount} of {SECTIONS.length} sections
                </span>
            </div>
            <div
                className="match-track"
                role="progressbar"
                aria-valuenow={completeness}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Profile completeness"
            >
                <div
                    className="match-fill"
                    style={{
                        width: `${completeness}%`,
                        background:
                            completeness === 100
                                ? 'var(--teal)'
                                : 'var(--amber)',
                    }}
                />
            </div>
            {next ? (
                <p className="profile-nudge">
                    <strong>Next:</strong> {next.nudge}. Profiles with every
                    section filled get read first.
                </p>
            ) : (
                <p className="profile-nudge is-done">
                    <strong>All set.</strong> Every section an agency reads is
                    filled in.
                </p>
            )}
            <ul className="profile-checklist">
                {SECTIONS.map((section) => {
                    const isDone = isSectionFilled(profile, section.id);

                    return (
                        <li key={section.id}>
                            <a
                                href={`#profile-${section.id}`}
                                className={isDone ? 'is-done' : ''}
                                data-testid={`check-profile-${section.id}`}
                            >
                                {isDone ? (
                                    <CircleCheck size={16} aria-hidden="true" />
                                ) : (
                                    <span
                                        className="profile-check-blank"
                                        aria-hidden="true"
                                    />
                                )}
                                <span>{section.label}</span>
                                <strong>{isDone ? 'Done' : 'Add'}</strong>
                            </a>
                        </li>
                    );
                })}
            </ul>
        </div>
    );
}

/** The shell every profile section shares. */
function Section({
    id,
    title,
    lede,
    action,
    children,
    empty,
    isEmpty,
    onDragOver,
    onDragLeave,
    onDrop,
    dragging,
}: {
    id: SectionId | 'cover-letter';
    title: string;
    lede?: string;
    action?: ReactNode;
    children: ReactNode;
    empty?: ReactNode;
    isEmpty: boolean;
    onDragOver?: (event: DragEvent<HTMLDivElement>) => void;
    onDragLeave?: (event: DragEvent<HTMLDivElement>) => void;
    onDrop?: (event: DragEvent<HTMLDivElement>) => void;
    dragging?: boolean;
}) {
    const { readOnly } = useApplicantProfile();

    return (
        <div
            id={`profile-${id}`}
            className={`profile-card ${dragging ? 'is-dragging' : ''}`}
            onDragOver={onDragOver}
            onDragLeave={onDragLeave}
            onDrop={onDrop}
        >
            <div className="profile-card-head">
                <h2>{title}</h2>
                {action}
            </div>
            {lede && !readOnly && <p className="profile-card-lede">{lede}</p>}

            {children}

            {isEmpty && empty ? (
                <div className="profile-card-empty">
                    {readOnly ? <p>Not added yet.</p> : empty}
                </div>
            ) : null}
        </div>
    );
}

function AddButton({
    label,
    onClick,
    testId,
}: {
    label: string;
    onClick: () => void;
    testId: string;
}) {
    const { readOnly } = useApplicantProfile();

    if (readOnly) {
        return null;
    }

    return (
        <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={onClick}
            data-testid={testId}
        >
            <Plus size={14} aria-hidden="true" /> {label}
        </Button>
    );
}

/** Name, headline and contact details, edited together. */
function DetailsForm({
    avatar,
    onDone,
}: {
    avatar: AvatarUpload;
    onDone: () => void;
}) {
    const { profile, replace } = useApplicantProfile();
    const [draft, setDraft] = useState({
        name: profile.name,
        headline: profile.headline,
        phone: profile.phone,
        location: profile.location,
        availability: profile.availability,
        pathway: profile.pathway,
    });

    const setField = (field: keyof typeof draft) => (value: string) =>
        setDraft((current) => ({ ...current, [field]: value as never }));

    return (
        <FormShell
            title="Edit details"
            description="Name, contact and the work you want."
            onSave={() => {
                replace({ ...profile, ...draft });
                onDone();
            }}
            onCancel={onDone}
        >
            <div className="flex items-center gap-4">
                <span className="inline-flex size-[72px] shrink-0 items-center justify-center overflow-hidden rounded-full border-[3px] border-[#379F9A] bg-[#E6F3F1] font-serif text-2xl font-extrabold text-[#183B56]">
                    {profile.avatarUrl ? (
                        <img
                            src={profile.avatarUrl}
                            alt=""
                            className="size-full object-cover"
                        />
                    ) : (
                        <span aria-hidden="true">
                            {getNameInitials(profile.name)}
                        </span>
                    )}
                </span>
                <Button
                    variant="outline"
                    size="lg"
                    type="button"
                    onClick={avatar.choose}
                    disabled={avatar.busy}
                    aria-busy={avatar.busy}
                    data-testid="button-drawer-change-photo"
                >
                    {avatar.busy ? 'Uploading…' : 'Change photo'}
                </Button>
            </div>
            <FormField
                placeholder="e.g. Juan Dela Cruz"
                label="Full name"
                value={draft.name}
                onChange={setField('name')}
                testId="input-profile-name"
            />
            <FormField
                label="Headline"
                value={draft.headline}
                placeholder="Electrical Technician"
                hint="Your trade and top skill."
                onChange={setField('headline')}
                testId="input-profile-headline"
            />
            <FormField
                placeholder="e.g. Quezon City, Metro Manila"
                label="Location"
                value={draft.location}
                onChange={setField('location')}
                testId="input-profile-location"
            />
            <PhoneCodeField value={draft.phone} onChange={setField('phone')} />
            <SelectField
                label="When can you start?"
                value={draft.availability}
                options={Object.entries(AVAILABILITY_LABELS)}
                onChange={setField('availability')}
                testId="select-profile-availability"
            />
            <SelectField
                label="Work you want"
                value={draft.pathway}
                options={[
                    ['landbased', 'Landbased'],
                    ['seabased', 'Seabased'],
                ]}
                onChange={setField('pathway')}
                testId="select-profile-pathway"
            />
            <div className="field">
                <span className="field-label">Email</span>
                <span className="flex min-h-[52px] items-center rounded-lg bg-[#F3F5F6] px-4 [overflow-wrap:anywhere] text-[#5D7180]">
                    {profile.email}
                </span>
                <p className="field-hint">Change it in Account settings.</p>
            </div>
        </FormShell>
    );
}

/** One-of-a-few choice in the Edit details drawer; may be left unset. */
function SelectField({
    label,
    value,
    options,
    onChange,
    testId,
}: {
    label: string;
    value: string;
    options: [string, string][];
    onChange: (value: string) => void;
    testId: string;
}) {
    return (
        <div className="field">
            <label className="field-label" htmlFor={testId}>
                {label}
            </label>
            <select
                id={testId}
                className="field-control"
                value={value}
                onChange={(event) => onChange(event.target.value)}
                data-testid={testId}
            >
                <option value="">Not set</option>
                {options.map(([option, text]) => (
                    <option key={option} value={option}>
                        {text}
                    </option>
                ))}
            </select>
        </div>
    );
}

/** Phone row of the Edit details drawer. */
function PhoneCodeField({
    value,
    onChange,
}: {
    value: string;
    onChange: (value: string) => void;
}) {
    return (
        <div className="field">
            <span className="field-label" id="profile-phone-label">
                Phone
            </span>
            <FlagPhoneField
                value={value}
                onChange={onChange}
                labelledBy="profile-phone-label"
                testIdPrefix="profile-phone"
            />
        </div>
    );
}

/** Mirrors the `summary` rule in `UpdateApplicantProfileRequest`. */
const SUMMARY_MAX_LENGTH = 5000;

function SummaryCard() {
    const { profile, replace, readOnly } = useApplicantProfile();
    const [editing, setEditing] = useState(false);
    const [draftSummary, setDraftSummary] = useState(profile.summary);

    const beginEdit = () => {
        setDraftSummary(profile.summary);
        setEditing(true);
    };

    const hasSummary = profile.summary.trim().length > 0;

    return (
        <Section
            id="summary"
            title="Personal summary"
            action={
                !editing &&
                !readOnly && (
                    <button
                        type="button"
                        className="profile-text-button"
                        onClick={beginEdit}
                        data-testid="button-edit-profile-summary"
                    >
                        {hasSummary ? 'Edit' : 'Add summary'}
                    </button>
                )
            }
            isEmpty={!hasSummary && !editing}
            empty={
                <p>
                    Three or four lines an agency reads first. Say what you do,
                    how long you have done it, and what you are looking for.
                </p>
            }
        >
            {editing && (
                <FormShell
                    title="Personal summary"
                    description="A short intro for agencies."
                    onSave={() => {
                        replace({ ...profile, summary: draftSummary });
                        setEditing(false);
                    }}
                    onCancel={() => setEditing(false)}
                >
                    <div className="field">
                        <label
                            className="field-label"
                            htmlFor="profile-summary-text"
                        >
                            Personal summary
                        </label>
                        <Textarea
                            id="profile-summary-text"
                            className="field-control"
                            rows={10}
                            maxLength={SUMMARY_MAX_LENGTH}
                            value={draftSummary}
                            placeholder="What you do, how long you have done it, what you want next."
                            aria-describedby="profile-summary-hint"
                            onChange={(event) =>
                                setDraftSummary(event.target.value)
                            }
                            data-testid="input-profile-summary"
                        />
                        <p
                            className="field-hint flex justify-between gap-3"
                            id="profile-summary-hint"
                        >
                            <span>Your trade, years, and best skills.</span>
                            <span>
                                {draftSummary.length} / {SUMMARY_MAX_LENGTH}
                            </span>
                        </p>
                    </div>
                    <p className="m-0 rounded-lg bg-[#F3F7F5] p-4 text-[15px] text-[#1F6F66]">
                        <b className="block text-[#102A43]">Tip</b>
                        Keep it short. Agencies read this first.
                    </p>
                </FormShell>
            )}
            {hasSummary && (
                <p className="profile-summary">{profile.summary.trim()}</p>
            )}
        </Section>
    );
}

/** Mirrors the `cover_letter` rule in `UpdateApplicantProfileRequest`. */
const COVER_LETTER_MAX_LENGTH = 5000;

/** Only the applicant sees this card; each application sends its own copy. */
function CoverLetterCard() {
    const { profile, replace } = useApplicantProfile();
    const [draft, setDraft] = useState<string | null>(null);
    const hasLetter = profile.coverLetter.trim().length > 0;

    return (
        <Section
            id="cover-letter"
            title="Default cover letter"
            lede="Each new application starts with this letter. You can change it before you send."
            action={
                <button
                    type="button"
                    className="profile-text-button"
                    onClick={() => setDraft(profile.coverLetter)}
                    data-testid="button-edit-cover-letter"
                >
                    {hasLetter ? 'Edit' : 'Add letter'}
                </button>
            }
            isEmpty={!hasLetter}
            empty={<p>Write it once, then adjust it for each job.</p>}
        >
            {draft !== null && (
                <FormShell
                    title="Default cover letter"
                    description="Only you see this until you apply."
                    onSave={() => {
                        replace({ ...profile, coverLetter: draft });
                        setDraft(null);
                    }}
                    onCancel={() => setDraft(null)}
                >
                    <div className="field">
                        <label
                            className="field-label"
                            htmlFor="profile-cover-letter-text"
                        >
                            Cover letter
                        </label>
                        <Textarea
                            id="profile-cover-letter-text"
                            className="field-control"
                            rows={14}
                            maxLength={COVER_LETTER_MAX_LENGTH}
                            value={draft}
                            placeholder="Why you are a good fit for the job."
                            aria-describedby="profile-cover-letter-hint"
                            onChange={(event) => setDraft(event.target.value)}
                            data-testid="input-profile-cover-letter"
                        />
                        <p
                            className="field-hint text-right"
                            id="profile-cover-letter-hint"
                        >
                            {draft.length} / {COVER_LETTER_MAX_LENGTH}
                        </p>
                    </div>
                </FormShell>
            )}
            {hasLetter && (
                <p className="profile-summary whitespace-pre-line">
                    {profile.coverLetter.trim()}
                </p>
            )}
        </Section>
    );
}

/** One row of a history list: an initial tile, the facts, and its actions. */
function Entry({
    initial,
    title,
    sub,
    meta,
    children,
    actions,
}: {
    initial: string;
    title: string;
    sub: string;
    meta: ReactNode;
    children?: ReactNode;
    actions: ReactNode;
}) {
    return (
        <li className="profile-entry">
            <span className="profile-entry-tile" aria-hidden="true">
                {initial.slice(0, 1).toUpperCase() || '·'}
            </span>
            <div className="profile-entry-body">
                <div className="profile-entry-head">
                    <div className="min-w-0">
                        <p className="profile-entry-title">{title}</p>
                        <p className="profile-entry-sub">{sub}</p>
                        <div className="profile-entry-meta">{meta}</div>
                    </div>
                    {actions}
                </div>
                {children}
            </div>
        </li>
    );
}

/** Editing state for a list section: `'new'` while adding, else an entry id. */
type EditingId = string | null;

type FieldErrors = Record<string, string>;

const MONTHS = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
];

/** "Mar 2021" (how the profile stores it) to "2021-03" (a month input). */
function toMonthInput(value: string): string {
    const [month, year] = value.split(' ');
    const index = MONTHS.indexOf(month);

    return index >= 0 && /^\d{4}$/.test(year ?? '')
        ? `${year}-${String(index + 1).padStart(2, '0')}`
        : '';
}

/** "2021-03" from a month input back to "Mar 2021". */
function fromMonthInput(value: string): string {
    const match = /^(\d{4})-(\d{2})$/.exec(value.trim());
    const month = match ? MONTHS[Number(match[2]) - 1] : undefined;

    return match && month ? `${month} ${match[1]}` : '';
}

function ExperienceCard() {
    const { profile, addExperience, updateExperience, removeExperience } =
        useApplicantProfile();

    const [editingId, setEditingId] = useState<EditingId>(null);

    return (
        <Section
            id="experience"
            title="Career history"
            lede="Most recent first. A short description of what you actually did is worth more than a list of duties."
            action={
                <AddButton
                    label="Add role"
                    onClick={() => setEditingId('new')}
                    testId="button-add-experience"
                />
            }
            isEmpty={profile.experiences.length === 0 && editingId !== 'new'}
            empty={<p>No roles yet. Most agencies expect at least one.</p>}
        >
            {editingId === 'new' && (
                <ExperienceForm
                    entry={{
                        id: newEntryId(),
                        role: '',
                        company: '',
                        start: '',
                        end: '',
                        location: '',
                        description: '',
                    }}
                    onCancel={() => setEditingId(null)}
                    onSave={(next) => {
                        addExperience(next);
                        setEditingId(null);
                    }}
                />
            )}
            <ul className="profile-entries">
                {profile.experiences.map((entry) => (
                    <Entry
                        key={entry.id}
                        initial={entry.company}
                        title={entry.role}
                        sub={[entry.company, entry.location]
                            .filter(Boolean)
                            .join(' · ')}
                        meta={
                            <p className="profile-entry-dates">
                                {entry.start} — {entry.end || 'Present'}
                            </p>
                        }
                        actions={
                            <EntryActions
                                testId={entry.id}
                                label={entry.role}
                                onEdit={() =>
                                    setEditingId(
                                        editingId === entry.id
                                            ? null
                                            : entry.id,
                                    )
                                }
                                onRemove={() => removeExperience(entry.id)}
                            />
                        }
                    >
                        {entry.description && (
                            <p className="profile-entry-description">
                                {entry.description}
                            </p>
                        )}
                        {editingId === entry.id && (
                            <ExperienceForm
                                entry={entry}
                                onRemove={() => {
                                    removeExperience(entry.id);
                                    setEditingId(null);
                                }}
                                onCancel={() => setEditingId(null)}
                                onSave={(next) => {
                                    updateExperience(entry.id, next);
                                    setEditingId(null);
                                }}
                            />
                        )}
                    </Entry>
                ))}
            </ul>
        </Section>
    );
}

function ExperienceForm({
    entry,
    onSave,
    onCancel,
    onRemove,
}: {
    entry: ResumeExperience;
    onSave: (entry: ResumeExperience) => void;
    onCancel: () => void;
    /** Set when editing a saved entry, so the drawer can offer Delete. */
    onRemove?: () => void;
}) {
    // Months stay in the input's own "2021-03" form while editing: browsers
    // without a month picker show a text box, and must accept partial typing.
    const [draft, setDraft] = useState(() => ({
        ...entry,
        start: toMonthInput(entry.start),
        end: toMonthInput(entry.end),
    }));
    // A role with no end date is the current job, so a new one starts ticked.
    const [stillHere, setStillHere] = useState(entry.end === '');
    const [errors, setErrors] = useState<FieldErrors>({});
    const isMonth = (value: string) => fromMonthInput(value) !== '';

    const validate = (): FieldErrors => {
        const found: FieldErrors = {};
        if (!draft.role.trim()) found.role = 'Enter the role you held.';
        if (!draft.company.trim()) found.company = 'Enter the company name.';
        if (!isMonth(draft.start)) {
            found.start = 'Choose when you started (YYYY-MM).';
        }
        if (stillHere) {
            return found;
        }
        if (!isMonth(draft.end)) {
            found.end = 'Choose when you left, or tick "I still work here".';
        } else if (isMonth(draft.start) && draft.end < draft.start) {
            found.end = 'The end cannot be before the start.';
        }

        return found;
    };

    return (
        <FormShell
            title={onRemove ? 'Edit role' : 'Add role'}
            description="Most recent job first."
            onDelete={onRemove}
            onSave={() => {
                const found = validate();
                setErrors(found);
                if (Object.keys(found).length === 0) {
                    onSave({
                        ...draft,
                        role: draft.role.trim(),
                        company: draft.company.trim(),
                        start: fromMonthInput(draft.start),
                        end: stillHere ? '' : fromMonthInput(draft.end),
                    });
                }
            }}
            onCancel={onCancel}
        >
            <FormField
                label="Role"
                required
                value={draft.role}
                placeholder="Electrical Technician"
                error={errors.role}
                onChange={(role) => setDraft({ ...draft, role })}
                testId="input-exp-role"
            />
            <FormField
                label="Company"
                required
                value={draft.company}
                placeholder="Company name"
                error={errors.company}
                onChange={(company) => setDraft({ ...draft, company })}
                testId="input-exp-company"
            />
            <FormField
                label="Location"
                value={draft.location}
                placeholder="City, country"
                onChange={(location) => setDraft({ ...draft, location })}
                testId="input-exp-location"
            />
            <div className="field-row is-paired">
                <FormField
                    label="From"
                    type="month"
                    required
                    value={draft.start}
                    placeholder="YYYY-MM"
                    error={errors.start}
                    onChange={(start) => setDraft({ ...draft, start })}
                    testId="input-exp-start"
                />
                <FormField
                    label="To"
                    // A disabled month box shows dashes; text lets it say "Present".
                    type={stillHere ? 'text' : 'month'}
                    disabled={stillHere}
                    value={stillHere ? '' : draft.end}
                    placeholder={stillHere ? 'Present' : 'YYYY-MM'}
                    error={errors.end}
                    onChange={(end) => setDraft({ ...draft, end })}
                    testId="input-exp-end"
                />
            </div>
            <DrawerCheckbox
                label="I still work here"
                checked={stillHere}
                onChange={setStillHere}
                testId="checkbox-exp-current"
            />
            <div className="field">
                <label className="field-label" htmlFor="input-exp-description">
                    What you did
                </label>
                <Textarea
                    id="input-exp-description"
                    className="field-control"
                    rows={5}
                    maxLength={5000}
                    value={draft.description}
                    placeholder="Main tasks, tools, results."
                    aria-describedby="input-exp-description-hint"
                    onChange={(event) =>
                        setDraft({ ...draft, description: event.target.value })
                    }
                    data-testid="input-exp-description"
                />
                <p className="field-hint" id="input-exp-description-hint">
                    2–4 short lines is enough.
                </p>
            </div>
        </FormShell>
    );
}

function EducationCard() {
    const { profile, addEducation, updateEducation, removeEducation } =
        useApplicantProfile();

    const [editingId, setEditingId] = useState<EditingId>(null);

    return (
        <Section
            id="education"
            title="Education"
            lede="Qualifications, licences and training that a listing may ask for by name."
            action={
                <AddButton
                    label="Add qualification"
                    onClick={() => setEditingId('new')}
                    testId="button-add-education"
                />
            }
            isEmpty={profile.education.length === 0 && editingId !== 'new'}
            empty={
                <p>
                    No qualifications listed. Many listings ask for at least a
                    high school certificate.
                </p>
            }
        >
            {editingId === 'new' && (
                <EducationForm
                    entry={{
                        id: newEntryId(),
                        school: '',
                        degree: '',
                        field: '',
                        start: '',
                        end: '',
                    }}
                    onCancel={() => setEditingId(null)}
                    onSave={(next) => {
                        addEducation(next);
                        setEditingId(null);
                    }}
                />
            )}
            <ul className="profile-entries">
                {profile.education.map((entry) => (
                    <Entry
                        key={entry.id}
                        initial={entry.school}
                        title={entry.degree}
                        sub={[entry.school, entry.field]
                            .filter(Boolean)
                            .join(' · ')}
                        meta={
                            <p className="profile-entry-dates">
                                {[entry.start, entry.end]
                                    .filter(Boolean)
                                    .join(' — ')}
                            </p>
                        }
                        actions={
                            <EntryActions
                                testId={entry.id}
                                label={entry.degree}
                                onEdit={() =>
                                    setEditingId(
                                        editingId === entry.id
                                            ? null
                                            : entry.id,
                                    )
                                }
                                onRemove={() => removeEducation(entry.id)}
                            />
                        }
                    >
                        {editingId === entry.id && (
                            <EducationForm
                                entry={entry}
                                onRemove={() => {
                                    removeEducation(entry.id);
                                    setEditingId(null);
                                }}
                                onCancel={() => setEditingId(null)}
                                onSave={(next) => {
                                    updateEducation(entry.id, next);
                                    setEditingId(null);
                                }}
                            />
                        )}
                    </Entry>
                ))}
            </ul>
        </Section>
    );
}

function EducationForm({
    entry,
    onSave,
    onCancel,
    onRemove,
}: {
    entry: ResumeEducation;
    onSave: (entry: ResumeEducation) => void;
    onCancel: () => void;
    /** Set when editing a saved entry, so the drawer can offer Delete. */
    onRemove?: () => void;
}) {
    const [draft, setDraft] = useState(entry);
    const [errors, setErrors] = useState<FieldErrors>({});
    const isYear = (value: string) => /^\d{4}$/.test(value);

    const validate = (): FieldErrors => {
        const found: FieldErrors = {};
        if (!draft.school.trim()) found.school = 'Enter the school name.';
        if (!draft.degree.trim()) found.degree = 'Enter the qualification.';
        if (!isYear(draft.start)) found.start = 'Enter a four-digit year.';
        if (draft.end && !isYear(draft.end)) {
            found.end = 'Enter a four-digit year.';
        } else if (draft.end && draft.end < draft.start) {
            found.end = 'The end cannot be before the start.';
        }

        return found;
    };

    return (
        <FormShell
            title={onRemove ? 'Edit qualification' : 'Add qualification'}
            description="Schools, diplomas, training."
            onDelete={onRemove}
            onSave={() => {
                const found = validate();
                setErrors(found);
                if (Object.keys(found).length === 0) {
                    onSave({
                        ...draft,
                        school: draft.school.trim(),
                        degree: draft.degree.trim(),
                    });
                }
            }}
            onCancel={onCancel}
        >
            <FormField
                label="Qualification"
                required
                value={draft.degree}
                placeholder="BS Electrical Engineering"
                error={errors.degree}
                onChange={(degree) => setDraft({ ...draft, degree })}
                testId="input-edu-degree"
            />
            <FormField
                label="School or institution"
                required
                value={draft.school}
                placeholder="School name"
                error={errors.school}
                onChange={(school) => setDraft({ ...draft, school })}
                testId="input-edu-school"
            />
            <FormField
                label="Field"
                optional
                value={draft.field}
                placeholder="Electrical installation"
                onChange={(field) => setDraft({ ...draft, field })}
                testId="input-edu-field"
            />
            <div className="field-row is-paired">
                <FormField
                    label="From (year)"
                    required
                    inputMode="numeric"
                    maxLength={4}
                    value={draft.start}
                    placeholder="2014"
                    error={errors.start}
                    onChange={(start) => setDraft({ ...draft, start })}
                    testId="input-edu-start"
                />
                <FormField
                    label="To (year)"
                    inputMode="numeric"
                    maxLength={4}
                    value={draft.end}
                    placeholder="2018"
                    error={errors.end}
                    onChange={(end) => setDraft({ ...draft, end })}
                    testId="input-edu-end"
                />
            </div>
        </FormShell>
    );
}

function CertificationCard() {
    const {
        profile,
        addCertification,
        updateCertification,
        removeCertification,
    } = useApplicantProfile();

    const [editingId, setEditingId] = useState<EditingId>(null);
    const today = new Date();

    return (
        <Section
            id="certifications"
            title="Licences & certifications"
            lede="Safety and trade certificates. Expiry dates matter — the match report only counts ones still current."
            action={
                <AddButton
                    label="Add certificate"
                    onClick={() => setEditingId('new')}
                    testId="button-add-certifications"
                />
            }
            isEmpty={profile.certifications.length === 0 && editingId !== 'new'}
            empty={
                <p>
                    No certifications yet. Safety training is required for most
                    landbased roles.
                </p>
            }
        >
            {editingId === 'new' && (
                <CertificationForm
                    entry={{
                        id: newEntryId(),
                        name: '',
                        issuer: '',
                        issueDate: '',
                        expiryDate: '',
                        credentialUrl: '',
                    }}
                    onCancel={() => setEditingId(null)}
                    onSave={(next) => {
                        addCertification(next);
                        setEditingId(null);
                    }}
                />
            )}
            <ul className="profile-entries">
                {profile.certifications.map((entry) => {
                    const expired =
                        entry.expiryDate !== '' &&
                        new Date(`${entry.expiryDate}T23:59:59`) < today;

                    return (
                        <Entry
                            key={entry.id}
                            initial={entry.issuer || entry.name}
                            title={entry.name}
                            sub={entry.issuer}
                            meta={
                                entry.expiryDate ? (
                                    <span
                                        className={`profile-badge ${expired ? 'is-warning' : ''}`}
                                    >
                                        {expired
                                            ? `Expired ${entry.expiryDate}`
                                            : `Valid until ${entry.expiryDate}`}
                                    </span>
                                ) : (
                                    <p className="profile-entry-dates">
                                        No expiry recorded
                                    </p>
                                )
                            }
                            actions={
                                <EntryActions
                                    testId={entry.id}
                                    label={entry.name}
                                    onEdit={() =>
                                        setEditingId(
                                            editingId === entry.id
                                                ? null
                                                : entry.id,
                                        )
                                    }
                                    onRemove={() =>
                                        removeCertification(entry.id)
                                    }
                                />
                            }
                        >
                            {editingId === entry.id && (
                                <CertificationForm
                                    entry={entry}
                                    onRemove={() => {
                                        removeCertification(entry.id);
                                        setEditingId(null);
                                    }}
                                    onCancel={() => setEditingId(null)}
                                    onSave={(next) => {
                                        updateCertification(entry.id, next);
                                        setEditingId(null);
                                    }}
                                />
                            )}
                        </Entry>
                    );
                })}
            </ul>
        </Section>
    );
}

function CertificationForm({
    entry,
    onSave,
    onCancel,
    onRemove,
}: {
    entry: ResumeCertification;
    onSave: (entry: ResumeCertification) => void;
    onCancel: () => void;
    /** Set when editing a saved entry, so the drawer can offer Delete. */
    onRemove?: () => void;
}) {
    const [draft, setDraft] = useState(entry);
    // Only a saved certificate with no expiry date starts ticked.
    const [noExpiry, setNoExpiry] = useState(
        Boolean(onRemove) && entry.expiryDate === '',
    );
    const [errors, setErrors] = useState<FieldErrors>({});

    const validate = (): FieldErrors => {
        const found: FieldErrors = {};
        if (!draft.name.trim()) found.name = 'Enter the certificate name.';
        if (!draft.issuer.trim()) found.issuer = 'Enter who issued it.';
        if (!noExpiry && !draft.expiryDate) {
            found.expiryDate =
                'Choose the expiry date, or tick "Doesn\'t expire".';
        } else if (
            !noExpiry &&
            draft.issueDate &&
            draft.expiryDate &&
            draft.expiryDate < draft.issueDate
        ) {
            found.expiryDate = 'The expiry cannot be before the issue date.';
        }
        if (
            draft.credentialUrl.trim() &&
            !/^https?:\/\/\S+\.\S+/i.test(draft.credentialUrl.trim())
        ) {
            found.credentialUrl = 'Enter a full link starting with https://';
        }

        return found;
    };

    return (
        <FormShell
            title={onRemove ? 'Edit certificate' : 'Add certificate'}
            description="Safety and trade licences."
            onDelete={onRemove}
            onSave={() => {
                const found = validate();
                setErrors(found);
                if (Object.keys(found).length === 0) {
                    onSave({
                        ...draft,
                        name: draft.name.trim(),
                        issuer: draft.issuer.trim(),
                        expiryDate: noExpiry ? '' : draft.expiryDate,
                        credentialUrl: draft.credentialUrl.trim(),
                    });
                }
            }}
            onCancel={onCancel}
        >
            <FormField
                label="Certificate name"
                required
                value={draft.name}
                placeholder="e.g. Electrical Installation NC II"
                error={errors.name}
                onChange={(name) => setDraft({ ...draft, name })}
                testId="input-cert-name"
            />
            <FormField
                label="Issued by"
                required
                value={draft.issuer}
                placeholder="e.g. TESDA"
                error={errors.issuer}
                onChange={(issuer) => setDraft({ ...draft, issuer })}
                testId="input-cert-issuer"
            />
            <div className="field-row is-paired">
                <FormField
                    label="Issued"
                    type="date"
                    value={draft.issueDate}
                    onChange={(issueDate) => setDraft({ ...draft, issueDate })}
                    testId="input-cert-issue"
                />
                <FormField
                    label="Expires"
                    // A disabled date box shows dashes; text lets it say so.
                    type={noExpiry ? 'text' : 'date'}
                    disabled={noExpiry}
                    value={noExpiry ? '' : draft.expiryDate}
                    placeholder={noExpiry ? 'No expiry' : undefined}
                    error={errors.expiryDate}
                    onChange={(expiryDate) =>
                        setDraft({ ...draft, expiryDate })
                    }
                    testId="input-cert-expiry"
                />
            </div>
            <DrawerCheckbox
                label="Doesn't expire"
                checked={noExpiry}
                onChange={setNoExpiry}
                testId="checkbox-cert-no-expiry"
            />
            <FormField
                label="Credential link"
                optional
                type="url"
                value={draft.credentialUrl}
                placeholder="Optional"
                error={errors.credentialUrl}
                onChange={(credentialUrl) =>
                    setDraft({ ...draft, credentialUrl })
                }
                testId="input-cert-url"
            />
            <p className="m-0 rounded-lg bg-[#FDF5E3] p-4 text-[15px] text-[#17334B]">
                Only current certificates count in the match report.
            </p>
        </FormShell>
    );
}

function SkillsCard() {
    const { profile, setSkills, readOnly } = useApplicantProfile();

    /** `'new'` while adding, a skill's id while editing it. */
    const [editingId, setEditingId] = useState<string | null>(null);

    const editingSkill = profile.skills.find((skill) => skill.id === editingId);

    const save = (draft: ResumeSkill) => {
        setSkills(
            editingSkill
                ? profile.skills.map((skill) =>
                      skill.id === draft.id ? draft : skill,
                  )
                : [...profile.skills, draft],
        );
        setEditingId(null);
    };

    const remove = (id: string) => {
        setSkills(profile.skills.filter((skill) => skill.id !== id));

        if (editingId === id) {
            setEditingId(null);
        }
    };

    return (
        <Section
            id="skills"
            title="Skills"
            lede="Use the words a listing actually uses. 'LV switchgear' matches more openings than 'electrical work'."
            action={
                <AddButton
                    label="Add skill"
                    onClick={() => setEditingId('new')}
                    testId="button-add-skills"
                />
            }
            isEmpty={profile.skills.length === 0 && editingId === null}
            empty={
                <p>
                    No skills yet. Add the ones you would be happy to be
                    interviewed on.
                </p>
            }
        >
            {profile.skills.length > 0 && (
                <ul className="m-0 mt-4 grid list-none grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-3 p-0">
                    {profile.skills.map((skill) => {
                        const dots = SKILL_LEVEL_DOTS[skill.level];

                        return (
                            <li
                                key={skill.id}
                                className="flex flex-col gap-2.5 rounded-lg border border-[#DBE3E5] bg-white pt-3.5 pr-2 pb-4 pl-4"
                            >
                                <div className="flex items-start gap-2">
                                    <span className="min-w-0 flex-1 pt-1.5 text-[15px] leading-[1.35] font-bold [overflow-wrap:anywhere] text-[#102A43]">
                                        {skill.name}
                                    </span>
                                    {!readOnly && (
                                        <>
                                            <button
                                                type="button"
                                                className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-[#1F6F66] hover:bg-[#F3F7F5]"
                                                aria-label={`Edit ${skill.name}`}
                                                aria-pressed={
                                                    editingId === skill.id
                                                }
                                                onClick={() =>
                                                    setEditingId(
                                                        editingId === skill.id
                                                            ? null
                                                            : skill.id,
                                                    )
                                                }
                                                data-testid={`button-edit-skill-${skill.id}`}
                                            >
                                                <Pencil
                                                    size={16}
                                                    aria-hidden="true"
                                                />
                                            </button>
                                            <button
                                                type="button"
                                                className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-[#5D7180] hover:bg-[#F3F7F5] hover:text-[#C4373C]"
                                                aria-label={`Remove ${skill.name}`}
                                                onClick={() => remove(skill.id)}
                                                data-testid={`button-remove-skill-${skill.id}`}
                                            >
                                                <Trash2
                                                    size={16}
                                                    aria-hidden="true"
                                                />
                                            </button>
                                        </>
                                    )}
                                </div>
                                <div className="flex items-center gap-3 pr-2">
                                    <span
                                        role="img"
                                        aria-label={`${skill.name}: ${skill.level}, level ${dots} of 4`}
                                        className="flex flex-1 gap-1"
                                    >
                                        {[1, 2, 3, 4].map((step) => (
                                            <span
                                                key={step}
                                                className={`h-1.5 flex-1 rounded-full ${step <= dots ? 'bg-[#379F9A]' : 'bg-[#E7ECEC]'}`}
                                            />
                                        ))}
                                    </span>
                                    <span
                                        className={`shrink-0 rounded-full px-2.5 py-[3px] text-xs font-bold ${dots >= 3 ? 'bg-[#D9EEEB] text-[#1F6F66]' : 'bg-[#ECEEF2] text-[#4B5B6B]'}`}
                                        aria-hidden="true"
                                    >
                                        {skill.level}
                                    </span>
                                </div>
                            </li>
                        );
                    })}
                </ul>
            )}

            {editingId !== null && (
                <SkillForm
                    key={editingId}
                    skill={
                        editingSkill ?? {
                            id: newEntryId(),
                            name: '',
                            level: 'Intermediate',
                        }
                    }
                    takenNames={profile.skills
                        .filter((skill) => skill.id !== editingId)
                        .map((skill) => skill.name.toLowerCase())}
                    onSave={save}
                    onCancel={() => setEditingId(null)}
                    onRemove={
                        editingSkill ? () => remove(editingSkill.id) : undefined
                    }
                />
            )}
        </Section>
    );
}

function SkillForm({
    skill,
    takenNames,
    onSave,
    onCancel,
    onRemove,
}: {
    skill: ResumeSkill;
    /** Lower-cased names of the applicant's other skills. */
    takenNames: string[];
    onSave: (skill: ResumeSkill) => void;
    onCancel: () => void;
    onRemove?: () => void;
}) {
    const [draft, setDraft] = useState(skill);
    const [error, setError] = useState('');

    return (
        <FormShell
            title={onRemove ? 'Edit skill' : 'Add skill'}
            description="One skill at a time."
            onDelete={onRemove}
            onSave={() => {
                const name = draft.name.trim();

                if (!name) {
                    setError('Enter the skill name.');
                } else if (takenNames.includes(name.toLowerCase())) {
                    setError('This skill is already on your profile.');
                } else {
                    onSave({ ...draft, name });
                }
            }}
            onCancel={onCancel}
        >
            <FormField
                label="Skill"
                required
                value={draft.name}
                placeholder="LV switchgear"
                hint="Use the words job posts use."
                error={error}
                onChange={(name) => setDraft({ ...draft, name })}
                testId="input-skill-name"
            />
            <fieldset className="m-0 flex flex-col gap-2.5 border-0 p-0">
                <legend className="mb-2.5 p-0 font-bold text-[#102A43]">
                    Level
                </legend>
                <div className="grid grid-cols-2 gap-2">
                    {SKILL_LEVELS.map((level) => (
                        <label
                            key={level}
                            className={`flex min-h-[52px] cursor-pointer items-center gap-2.5 rounded-lg px-3.5 ${
                                draft.level === level
                                    ? 'border-2 border-[#379F9A] bg-[#F3FAF8] font-bold'
                                    : 'border border-[#C9D3D6]'
                            }`}
                        >
                            <input
                                type="radio"
                                name="skill-level"
                                value={level}
                                checked={draft.level === level}
                                onChange={() => setDraft({ ...draft, level })}
                                className="size-5 accent-[#379F9A]"
                                data-testid={`radio-skill-level-${level.toLowerCase()}`}
                            />
                            {level}
                        </label>
                    ))}
                </div>
            </fieldset>
        </FormShell>
    );
}

/** Mirrors `StoreApplicantDocumentsRequest`. */
const DOCUMENT_TYPES = /\.(pdf|docx)$/i;
const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024;
const MAX_FILES_PER_UPLOAD = 10;

/** Files on their way to the server, and how far along the bar is. */
type Uploading = {
    names: string[];
    percent: number;
};

function DocumentsCard() {
    const { profile } = useApplicantProfile();
    const fileInput = useRef<HTMLInputElement | null>(null);
    const [uploading, setUploading] = useState<Uploading | null>(null);
    const [removingId, setRemovingId] = useState<string | null>(null);
    const [dragging, setDragging] = useState(false);
    const [fileError, setFileError] = useState('');
    const uploadButtonRef = useRef<HTMLButtonElement | null>(null);

    function chooseFiles(list: FileList | null | undefined): void {
        setDragging(false);
        const files = Array.from(list ?? []);

        if (files.length === 0) {
            return;
        }

        if (files.length > MAX_FILES_PER_UPLOAD) {
            setFileError(
                `Choose up to ${MAX_FILES_PER_UPLOAD} files at a time.`,
            );

            return;
        }

        const wrongType = files.find((file) => !DOCUMENT_TYPES.test(file.name));
        if (wrongType) {
            setFileError(`${wrongType.name} is not a PDF or DOCX file.`);

            return;
        }

        const tooLarge = files.find((file) => file.size > MAX_DOCUMENT_BYTES);
        if (tooLarge) {
            setFileError(`${tooLarge.name} is larger than 10 MB.`);

            return;
        }

        setFileError('');
        router.post(
            ApplicantProfileController.storeDocuments.url(),
            { documents: files },
            {
                forceFormData: true,
                preserveScroll: true,
                preserveState: true,
                onStart: () =>
                    setUploading({
                        names: files.map((file) => file.name),
                        percent: 0,
                    }),
                onProgress: (progress) =>
                    setUploading((current) =>
                        current
                            ? {
                                  ...current,
                                  percent: Math.round(
                                      progress?.percentage ?? 0,
                                  ),
                              }
                            : current,
                    ),
                onError: (errors) =>
                    setFileError(
                        Object.values(errors)[0] ??
                            'Your files were not uploaded. Please try again.',
                    ),
                onFinish: () => {
                    setUploading(null);
                    uploadButtonRef.current?.focus();
                },
            },
        );
    }

    function remove(document: ResumeDocument): void {
        router.delete(
            ApplicantProfileController.destroyDocument.url(
                document.id.replace(/^doc-/, ''),
            ),
            {
                preserveScroll: true,
                preserveState: true,
                onStart: () => setRemovingId(document.id),
                onFinish: () => setRemovingId(null),
                onError: () =>
                    toast.error(
                        `${document.name} was not removed. Please try again.`,
                    ),
            },
        );
    }

    const uploadLabel = uploading
        ? uploading.names.length === 1
            ? uploading.names[0]
            : `${uploading.names.length} files`
        : '';

    return (
        <Section
            id="documents"
            title="Resumé & documents"
            lede="Keep your resumé and the papers agencies ask for here, then pick them in one click each time you apply."
            action={
                <Button
                    ref={uploadButtonRef}
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => fileInput.current?.click()}
                    disabled={uploading !== null}
                    data-testid="button-upload-document"
                >
                    <Upload size={14} aria-hidden="true" /> Upload
                </Button>
            }
            isEmpty={false}
            onDragOver={(event) => {
                event.preventDefault();
                setDragging(true);
            }}
            onDragLeave={(event) => {
                if (
                    !event.currentTarget.contains(
                        event.relatedTarget as Node | null,
                    )
                ) {
                    setDragging(false);
                }
            }}
            onDrop={(event) => {
                event.preventDefault();
                if (uploading === null) {
                    chooseFiles(event.dataTransfer.files);
                }
            }}
            dragging={dragging}
        >
            <input
                ref={fileInput}
                type="file"
                multiple
                accept=".pdf,.docx"
                className="sr-only"
                aria-label="Upload documents"
                data-testid="input-profile-upload"
                onChange={(event) => {
                    chooseFiles(event.target.files);
                    // Cleared at once so the same file can be chosen again.
                    event.target.value = '';
                }}
            />

            {(uploading || profile.documents.length > 0) && (
                <ul className="profile-docs">
                    {uploading && (
                        <li
                            className="profile-doc"
                            data-testid="profile-upload-progress"
                        >
                            <p className="sr-only" role="status">
                                Uploading {uploadLabel} {uploading.percent}%
                            </p>
                            <span
                                className="profile-doc-icon"
                                aria-hidden="true"
                            >
                                <FileText size={18} />
                            </span>
                            <div className="min-w-0 flex-1" aria-hidden="true">
                                <p className="profile-entry-title">
                                    {uploadLabel}
                                </p>
                                <span className="apply-upload-progress mt-2">
                                    <span
                                        style={{
                                            transform: `scaleX(${uploading.percent / 100})`,
                                        }}
                                    />
                                </span>
                                <p className="profile-entry-dates">
                                    Uploading… {uploading.percent}%
                                </p>
                            </div>
                        </li>
                    )}
                    {profile.documents.map((document) => (
                        <li
                            className="profile-doc"
                            key={document.id}
                            aria-busy={removingId === document.id}
                        >
                            <span
                                className="profile-doc-icon"
                                aria-hidden="true"
                            >
                                <FileText size={18} />
                            </span>
                            <div className="min-w-0 flex-1">
                                <p className="profile-entry-title">
                                    {document.name}
                                </p>
                                <p className="profile-entry-dates">
                                    {document.uploadedAt} · {document.size}
                                </p>
                            </div>
                            {document.primary && (
                                <span className="profile-badge">Primary</span>
                            )}
                            <button
                                type="button"
                                className="profile-icon-button is-danger"
                                aria-label={`Remove ${document.name}`}
                                disabled={removingId !== null}
                                onClick={() => remove(document)}
                                data-testid={`button-remove-document-${document.id}`}
                            >
                                <Trash2 size={15} aria-hidden="true" />
                            </button>
                        </li>
                    ))}
                </ul>
            )}

            <p className="profile-drop">
                {profile.documents.length === 0
                    ? 'No documents yet — add your resumé so applying takes one click. '
                    : ''}
                Drop PDF or DOCX files here, up to 10 MB each. PDFs can also be
                picked for a listing's required documents.
            </p>

            {fileError && <FieldError>{fileError}</FieldError>}
        </Section>
    );
}

function EntryActions({
    testId,
    label,
    onEdit,
    onRemove,
}: {
    testId: string;
    label: string;
    onEdit: () => void;
    onRemove: () => void;
}) {
    const { readOnly } = useApplicantProfile();

    if (readOnly) {
        return null;
    }

    return (
        <div className="profile-entry-actions">
            <button
                type="button"
                className="profile-text-button"
                onClick={onEdit}
                data-testid={`button-edit-${testId}`}
            >
                Edit
            </button>
            <button
                type="button"
                className="profile-icon-button is-danger"
                aria-label={`Remove ${label}`}
                onClick={onRemove}
                data-testid={`button-remove-${testId}`}
            >
                <Trash2 size={15} aria-hidden="true" />
            </button>
        </div>
    );
}

/** A large tick box for a drawer, e.g. "I still work here". */
function DrawerCheckbox({
    label,
    checked,
    onChange,
    testId,
}: {
    label: string;
    checked: boolean;
    onChange: (checked: boolean) => void;
    testId: string;
}) {
    return (
        <label className="flex min-h-12 cursor-pointer items-center gap-3 font-semibold">
            <input
                type="checkbox"
                className="size-[22px] shrink-0 accent-[#379F9A]"
                checked={checked}
                onChange={(event) => onChange(event.target.checked)}
                data-testid={testId}
            />
            {label}
        </label>
    );
}

/**
 * Every add and edit form opens in a side drawer: the page stays in view
 * behind it, and Save, Cancel and Delete sit in a bar that never scrolls away.
 */
function FormShell({
    children,
    title,
    description,
    onSave,
    onCancel,
    onDelete,
}: {
    children: ReactNode;
    title: string;
    description: string;
    onSave: () => void;
    onCancel: () => void;
    /** Shown only when editing an entry that already exists. */
    onDelete?: () => void;
}) {
    return (
        <Sheet open onOpenChange={(open) => !open && onCancel()}>
            <SheetContent
                className="w-full gap-0 bg-white text-base text-[#17334B] sm:max-w-[520px] [&>button:last-child]:hidden"
                data-testid="profile-drawer"
                onEscapeKeyDown={(event) => {
                    // Escape inside an open list (the phone code picker) closes only that list.
                    if (
                        event.target instanceof Element &&
                        event.target.closest('[data-popup-open]')
                    ) {
                        event.preventDefault();
                    }
                }}
            >
                <SheetHeader className="flex-row items-start gap-3 border-b border-[#E7ECEC] px-6 py-5">
                    <div className="flex min-w-0 flex-1 flex-col gap-1">
                        <SheetTitle className="font-serif text-2xl leading-tight font-extrabold tracking-[-0.03em] text-[#102A43]">
                            {title}
                        </SheetTitle>
                        <SheetDescription className="text-[15px] text-[#5D7180]">
                            {description}
                        </SheetDescription>
                    </div>
                    <SheetClose
                        className="-mt-1.5 -mr-2.5 inline-flex size-12 shrink-0 items-center justify-center rounded-lg text-[#17334B] hover:bg-[#F3F7F5]"
                        aria-label="Close"
                    >
                        <X size={24} aria-hidden="true" />
                    </SheetClose>
                </SheetHeader>
                <div className="profile-drawer-body min-h-0 flex-1 overflow-y-auto p-6">
                    <div className="apply-field-stack">{children}</div>
                </div>
                <div className="flex items-center gap-3 border-t border-[#E7ECEC] px-6 py-4">
                    {onDelete && (
                        <button
                            type="button"
                            className="h-[52px] px-2 font-bold! text-[#C4373C] hover:underline"
                            onClick={onDelete}
                            data-testid="button-delete-entry"
                        >
                            Delete
                        </button>
                    )}
                    <button
                        type="button"
                        className="ml-auto h-[52px] rounded-lg border-2 border-[#183B56] bg-white px-5 font-bold! text-[#183B56] hover:bg-[#F3F7F5]"
                        onClick={onCancel}
                        data-testid="button-cancel-entry"
                    >
                        Cancel
                    </button>
                    <button
                        type="button"
                        className="h-[52px] rounded-lg bg-[#F3B344] px-7 font-bold! text-[#102A43] hover:bg-[#E5A32B]"
                        onClick={onSave}
                        data-testid="button-save-entry"
                    >
                        Save
                    </button>
                </div>
            </SheetContent>
        </Sheet>
    );
}

function FormField({
    label,
    value,
    onChange,
    testId,
    error,
    hint,
    optional = false,
    type = 'text',
    ...input
}: {
    label: string;
    value: string;
    onChange: (value: string) => void;
    testId: string;
    error?: string;
    hint?: string;
    /** Marks the label "(optional)", as the drawers do. */
    optional?: boolean;
    type?: 'text' | 'month' | 'date' | 'url' | 'tel';
} & Pick<
    InputHTMLAttributes<HTMLInputElement>,
    'placeholder' | 'required' | 'inputMode' | 'maxLength' | 'disabled'
>) {
    const describedBy = error
        ? `${testId}-error`
        : hint
          ? `${testId}-hint`
          : undefined;

    return (
        <div className="field">
            <label className="field-label" htmlFor={testId}>
                {label}
                {optional && (
                    <span className="font-normal text-[#5D7180]">
                        {' '}
                        (optional)
                    </span>
                )}
            </label>
            <input
                {...input}
                id={testId}
                type={type}
                className="field-control"
                value={value}
                aria-invalid={error ? true : undefined}
                aria-describedby={describedBy}
                onChange={(event) => onChange(event.target.value)}
                data-testid={testId}
            />
            {error ? (
                <FieldError id={`${testId}-error`}>{error}</FieldError>
            ) : (
                hint && (
                    <p className="field-hint" id={`${testId}-hint`}>
                        {hint}
                    </p>
                )
            )}
        </div>
    );
}
