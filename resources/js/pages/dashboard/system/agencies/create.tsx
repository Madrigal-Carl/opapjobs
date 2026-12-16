import { Head, Link, router, setLayoutProps } from '@inertiajs/react';
import {
    Building2,
    ChevronLeft,
    ChevronRight,
    CircleCheck,
    Ship,
    TriangleAlert,
    Users,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { useState } from 'react';
import { toast } from 'sonner';
import { StepBar } from '@/components/dashboard/step-bar';
import { PageHeader } from '@/components/dashboard/page-header';
import { DashboardPage } from '@/components/dashboard/page';
import { FlagPhoneField } from '@/components/ui/flag-phone-field';
import { useFormChanges } from '@/hooks/use-form-changes';
import type { Pathway } from '@/types/agency';
import {
    AgencyLogoField,
    useFilePreview,
} from '@/components/system/agency-logo-field';
import { cn } from '@/lib/utils';
import * as system from '@/routes/dashboard/system';
import {
    create as agencyCreate,
    edit as agencyEdit,
    show as agencyShow,
    store as agencyStore,
    update as agencyUpdate,
} from '@/routes/dashboard/system/agencies';
import type { SystemAgency } from '@/types/system-agency';
import {
    isSlug,
    kebab,
    looksLikeUrl,
    slugInput,
    withScheme,
} from '@/lib/format';
import { Button } from '@/components/ui/button';

/**
 * Adding an Agency (§4.4), and editing one with the same steps.
 *
 * Three short steps rather than one long form: the record has three genuinely
 * different concerns — who the Agency is, how to reach it, and who runs it —
 * and a single scroll hides the last one. Each step validates before it lets
 * the next one open, so a mistake is reported next to the field rather than
 * at the end of a page the user has already filled in.
 *
 * The admin is created with the Agency rather than afterwards, because an
 * Agency with no admin is not a valid state (§2.2) and could never be
 * reached again from this console.
 */

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const STEPS = [
    {
        title: 'Identity',
        description: 'How the Agency is named, licensed and filed.',
        summary: 'Name, slug, pathway, licence, city',
        tip: {
            title: 'Have ready',
            items: [
                'DMW licence number',
                'Agency email and phone',
                'Admin’s name and email',
                'Number of staff seats',
            ],
            footer: 'The admin verifies their email when they first sign in.',
        },
    },
    {
        title: 'Contact',
        description: 'How applicants and the platform reach the Agency.',
        summary: 'Email, phone, address, website, socials, about',
        tip: {
            title: 'Where this shows',
            items: [
                'Email and phone: Agency page',
                'Address: Agency page',
                'Website and socials: icon links',
                'About: top of the Agency page',
            ],
            footer: 'You can change these later from Agency detail.',
        },
    },
    {
        title: 'Access',
        description: 'The Agency admin and how many staff can sign in.',
        summary: 'Agency admin, staff seats, status',
        tip: {
            title: 'What happens next',
            items: [
                'Agency is created',
                'Admin signs in with the default password',
                'Admin verifies their email and chooses a password',
                'Admin adds staff up to the seat limit',
            ],
            footer: 'The admin can ask for a new email when they sign in.',
        },
    },
];

/** Edit keeps the same steps; step 3 drops the admin, so its text changes. */
const EDIT_STEPS = [
    {
        ...STEPS[0],
        tip: {
            title: 'Good to know',
            items: [
                'Changing the slug changes the Agency page address',
                'Pathway is locked once the Agency has job posts',
            ],
            footer: 'Changes show on the public site as soon as you save.',
        },
    },
    STEPS[1],
    {
        title: 'Access',
        description: 'How many staff can sign in.',
        summary: 'Staff seats',
        tip: {
            title: 'Elsewhere on Agency detail',
            items: ['Change admin', 'Mark verified', 'Suspend or archive'],
            footer: 'Seats can’t go below the staff already using them.',
        },
    },
];
const PATHWAYS = [
    {
        value: 'landbased' as const,
        label: 'Land-based',
        hint: 'Hospitals, hotels, construction',
        icon: Building2,
    },
    {
        value: 'seabased' as const,
        label: 'Sea-based',
        hint: 'Ships, cruise lines, offshore',
        icon: Ship,
    },
];

const SEAT_TIERS: {
    id: string;
    label: string;
    seats: number | null;
    hint: string;
    isDefault?: boolean;
}[] = [
    { id: 'starter', label: 'Starter', seats: 4, hint: 'Small agencies' },
    {
        id: 'standard',
        label: 'Standard',
        seats: 8,
        hint: 'Most agencies',
        isDefault: true,
    },
    { id: 'growth', label: 'Growth', seats: 12, hint: 'Large or busy teams' },
    { id: 'custom', label: 'Custom', seats: null, hint: 'Set your own number' },
];

const SOCIALS = [
    {
        key: 'facebookUrl',
        label: 'Facebook',
        testId: 'facebook',
        placeholder: 'facebook.com/…',
    },
    {
        key: 'instagramUrl',
        label: 'Instagram',
        testId: 'instagram',
        placeholder: 'instagram.com/…',
    },
    { key: 'xUrl', label: 'X', testId: 'x', placeholder: 'x.com/…' },
] as const;

const labelClass = 'text-base font-semibold text-[#17334B]';
const optClass = 'text-[13px] font-medium text-[#5D7180]';
const hintClass = 'text-sm text-[#5D7180]';
const inputClass =
    'box-border h-[52px] w-full rounded-lg border border-[#C9D3D8] bg-white px-3.5 text-base text-[#17334B] placeholder:text-[#8394A0] focus:border-[#379F9A] focus:outline-3 focus:outline-[#A9DDD8] aria-invalid:border-[#C4373C]';

/** Label, optional tag, the control, then its error or hint. */
function Field({
    id,
    label,
    optional = false,
    hint,
    error,
    children,
}: {
    id: string;
    label: string;
    optional?: boolean;
    hint?: string;
    error?: string;
    children: ReactNode;
}) {
    return (
        <div className="flex min-w-0 flex-col gap-2">
            <label htmlFor={id} className={labelClass}>
                {label}
                {optional && <span className={optClass}> (optional)</span>}
            </label>
            {children}
            {error ? (
                <p role="alert" className="text-sm font-medium text-[#C4373C]">
                    {error}
                </p>
            ) : (
                hint && <p className={hintClass}>{hint}</p>
            )}
        </div>
    );
}

type AgencyDraft = {
    agencyName: string;
    slug: string;
    pathway: Pathway;
    dmwLicenseNumber: string;
    headquartersCity: string;
    yearEstablished: string;
    agencySize: string;
    publicEmail: string;
    publicPhone: string;
    publicAddress: string;
    websiteUrl: string;
    facebookUrl: string;
    instagramUrl: string;
    xUrl: string;
    about: string;
    agencyUserLimit: string;
    adminName: string;
    adminEmail: string;
    licenceVerified: boolean;
    activeOnCreate: boolean;
};

type StringKey = Exclude<
    keyof AgencyDraft,
    'pathway' | 'licenceVerified' | 'activeOnCreate'
>;

/** The saved record as form text; admin and status fields stay empty because edit hides them. */
function draftFrom(agency: SystemAgency): AgencyDraft {
    return {
        ...EMPTY_DRAFT,
        agencyName: agency.agencyName,
        slug: agency.slug,
        pathway: agency.pathway,
        dmwLicenseNumber: agency.dmwLicenseNumber,
        headquartersCity: agency.headquartersCity,
        yearEstablished:
            agency.yearEstablished === null
                ? ''
                : String(agency.yearEstablished),
        agencySize: agency.agencySize ?? '',
        publicEmail: agency.publicEmail ?? '',
        publicPhone: agency.publicPhone ?? '+63',
        publicAddress: agency.publicAddress ?? '',
        websiteUrl: agency.websiteUrl ?? '',
        facebookUrl: agency.facebookUrl ?? '',
        instagramUrl: agency.instagramUrl ?? '',
        xUrl: agency.xUrl ?? '',
        about: agency.about ?? '',
        agencyUserLimit: String(agency.agencyUserLimit),
    };
}

const EMPTY_DRAFT: AgencyDraft = {
    agencyName: '',
    slug: '',
    pathway: 'landbased',
    dmwLicenseNumber: '',
    headquartersCity: '',
    yearEstablished: '',
    agencySize: '',
    publicEmail: '',
    publicPhone: '+63',
    publicAddress: '',
    websiteUrl: '',
    facebookUrl: '',
    instagramUrl: '',
    xUrl: '',
    about: '',
    agencyUserLimit: '8',
    adminName: '',
    adminEmail: '',
    licenceVerified: false,
    activeOnCreate: true,
};

type DraftErrors = Partial<Record<StringKey, string>>;

/** Format checks only; the server owns uniqueness and reports it per field. */
function validate(
    step: number,
    values: AgencyDraft,
    editing = false,
    seatsUsed = 0,
): DraftErrors {
    const errors: DraftErrors = {};

    if (step === 1) {
        const name = values.agencyName.trim();
        const slug = values.slug.trim();

        if (name === '') {
            errors.agencyName = 'Enter the Agency name.';
        }

        if (slug === '') {
            errors.slug = 'Enter a slug.';
        } else if (!isSlug(slug)) {
            errors.slug =
                'Use lowercase letters, numbers and single hyphens, e.g. kalinaw-staffing.';
        }

        const licence = values.dmwLicenseNumber.trim();

        if (licence === '') {
            errors.dmwLicenseNumber = 'Enter the DMW licence number.';
        }

        if (values.headquartersCity.trim() === '') {
            errors.headquartersCity = 'Enter the city the Agency is based in.';
        }

        if (
            values.yearEstablished.trim() !== '' &&
            !/^\d{4}$/.test(values.yearEstablished.trim())
        ) {
            errors.yearEstablished = 'Enter a four-digit year, e.g. 2009.';
        }
    }

    if (step === 2) {
        const email = values.publicEmail.trim();

        if (email !== '' && !EMAIL_PATTERN.test(email)) {
            errors.publicEmail =
                'Enter a valid email address, or leave it empty.';
        }

        if (values.facebookUrl !== '' && !looksLikeUrl(values.facebookUrl)) {
            errors.facebookUrl = 'Enter a full web address, or leave it empty.';
        }

        if (values.instagramUrl !== '' && !looksLikeUrl(values.instagramUrl)) {
            errors.instagramUrl =
                'Enter a full web address, or leave it empty.';
        }

        if (values.xUrl !== '' && !looksLikeUrl(values.xUrl)) {
            errors.xUrl = 'Enter a full web address, or leave it empty.';
        }

        if (values.websiteUrl !== '' && !looksLikeUrl(values.websiteUrl)) {
            errors.websiteUrl = 'Enter a full web address, or leave it empty.';
        }

        if (values.about.length > 20_000) {
            errors.about = 'Keep the description under 20,000 characters.';
        }
    }

    if (step === 3) {
        const limit = Number(values.agencyUserLimit);

        if (
            values.agencyUserLimit.trim() === '' ||
            !Number.isInteger(limit) ||
            limit < 1
        ) {
            errors.agencyUserLimit =
                'Enter a whole number of seats, at least 1.';
        } else if (limit < seatsUsed) {
            errors.agencyUserLimit = `${seatsUsed} seats are already in use, including the admin. Enter at least ${seatsUsed}.`;
        }

        // Edit hides the admin fields: the admin changes from Agency detail.
        if (!editing) {
            if (values.adminName.trim() === '') {
                errors.adminName = 'Enter the name of the Agency’s admin.';
            }

            const adminEmail = values.adminEmail.trim().toLowerCase();

            if (adminEmail === '') {
                errors.adminEmail = 'Enter the admin’s email address.';
            } else if (!EMAIL_PATTERN.test(adminEmail)) {
                errors.adminEmail = 'Enter a valid email address.';
            }
        }
    }

    return errors;
}

export default function SystemAgencyCreate({
    agency,
    seatsUsed = 0,
    pathwayLocked = false,
    defaultPassword = '',
}: {
    /** Present on the edit route: the same steps, filled in with this record. */
    agency?: SystemAgency;
    seatsUsed?: number;
    pathwayLocked?: boolean;
    /** What the new admin signs in with the first time; sent when adding. */
    defaultPassword?: string;
}) {
    const editing = agency !== undefined;
    const form = useFormChanges<AgencyDraft>(
        agency ? draftFrom(agency) : EMPTY_DRAFT,
    );

    if (agency) {
        setLayoutProps({
            breadcrumbs: [
                { title: 'Agencies', href: system.agencies() },
                { title: agency.agencyName, href: agencyShow(agency.id) },
                { title: 'Edit', href: agencyEdit(agency.id) },
            ],
        });
    }

    const [step, setStep] = useState(1);
    const [errors, setErrors] = useState<DraftErrors>({});
    const [reached, setReached] = useState(editing ? 3 : 1);
    const [slugEdited, setSlugEdited] = useState(editing);
    const [customSeats, setCustomSeats] = useState(
        agency !== undefined &&
            !SEAT_TIERS.some((tier) => tier.seats === agency.agencyUserLimit),
    );
    const [logo, setLogo] = useState<File | null>(null);
    const [logoError, setLogoError] = useState<string | undefined>();
    const logoPreview = useFilePreview(logo);
    const [saving, setSaving] = useState(false);

    function clearError(key: StringKey) {
        setErrors((current) =>
            current[key] === undefined
                ? current
                : { ...current, [key]: undefined },
        );
    }

    function updateName(name: string) {
        clearError('agencyName');
        form.setValue('agencyName', name);

        // The slug follows the name until it is edited by hand, which is what
        // people expect on the first pass and harmless once they take over.
        if (!slugEdited) {
            form.setValue('slug', kebab(name));
        }
    }

    function goTo(next: number) {
        const found = validate(step, form.values, editing, seatsUsed);
        const stepKeys = errorsForStep(step);

        if (stepKeys.some((key) => found[key] !== undefined)) {
            setErrors(found);
            return;
        }

        setErrors({});
        setReached((current) => Math.max(current, next));
        setStep(next);
    }

    function errorsForStep(which: number): StringKey[] {
        if (which === 1) {
            return [
                'agencyName',
                'slug',
                'dmwLicenseNumber',
                'headquartersCity',
                'yearEstablished',
                'agencySize',
            ];
        }

        if (which === 2) {
            return [
                'publicEmail',
                'publicPhone',
                'publicAddress',
                'facebookUrl',
                'instagramUrl',
                'xUrl',
                'websiteUrl',
                'about',
            ];
        }

        return editing
            ? ['agencyUserLimit']
            : ['agencyUserLimit', 'adminName', 'adminEmail'];
    }

    function submit() {
        const found = validate(3, form.values, editing, seatsUsed);
        const stepKeys = errorsForStep(3);

        if (stepKeys.some((key) => found[key] !== undefined)) {
            setErrors(found);
            setStep(3);
            return;
        }

        const values = form.values;
        const optional = (value: string) => value.trim() || null;
        const url = (value: string) =>
            value.trim() === '' ? null : withScheme(value);

        const admin = editing
            ? {}
            : {
                  admin_name: values.adminName.trim(),
                  admin_email: values.adminEmail.trim().toLowerCase(),
                  licence_verified: values.licenceVerified,
                  active_on_create: values.activeOnCreate,
              };

        router.post(
            agency ? agencyUpdate(agency.id).url : agencyStore().url,
            {
                agency_name: values.agencyName.trim(),
                slug: values.slug.trim(),
                pathway: values.pathway,
                dmw_license_number: values.dmwLicenseNumber.trim(),
                headquarters_city: values.headquartersCity.trim(),
                year_established: optional(values.yearEstablished),
                agency_size: optional(values.agencySize),
                public_email: optional(values.publicEmail),
                // A bare country code means no number was typed.
                public_phone:
                    values.publicPhone.trim().split(' ').length > 1
                        ? values.publicPhone.trim()
                        : null,
                public_address: optional(values.publicAddress),
                website_url: url(values.websiteUrl),
                facebook_url: url(values.facebookUrl),
                instagram_url: url(values.instagramUrl),
                x_url: url(values.xUrl),
                about: optional(values.about),
                agency_user_limit: values.agencyUserLimit.trim(),
                ...admin,
                logo,
            },
            {
                forceFormData: true,
                onStart: () => setSaving(true),
                onFinish: () => setSaving(false),
                onSuccess: () =>
                    toast.success(
                        editing
                            ? `Changes to “${values.agencyName.trim()}” saved.`
                            : `“${values.agencyName.trim()}” added. ${values.adminName.trim()} can sign in with the default password once you share it.`,
                    ),
                onError: (serverErrors) => {
                    const mapped: DraftErrors = {};

                    for (const [key, message] of Object.entries(serverErrors)) {
                        if (key === 'logo') {
                            continue;
                        }

                        const draftKey = key.replace(
                            /_([a-z])/g,
                            (_, letter: string) => letter.toUpperCase(),
                        ) as StringKey;
                        mapped[draftKey] = message;
                    }

                    setErrors(mapped);
                    setLogoError(serverErrors.logo);

                    const shown = new Set<string>([
                        ...errorsForStep(1),
                        ...errorsForStep(2),
                        ...errorsForStep(3),
                    ]);
                    const unplaced = Object.keys(mapped).find(
                        (key) => !shown.has(key),
                    );

                    if (unplaced) {
                        toast.error(mapped[unplaced as StringKey]);
                    }

                    const firstStep = serverErrors.logo
                        ? 1
                        : [1, 2, 3].find((which) =>
                              errorsForStep(which).some(
                                  (key) => mapped[key] !== undefined,
                              ),
                          );

                    if (firstStep !== undefined) {
                        setStep(firstStep);
                    }
                },
            },
        );
    }

    const summaryRows = [
        {
            label: 'Agency',
            step: 1,
            text: [
                form.values.agencyName.trim(),
                form.values.slug.trim() && `/${form.values.slug.trim()}`,
                form.values.pathway === 'landbased' ? 'Landbased' : 'Seabased',
            ]
                .filter(Boolean)
                .join(' · '),
        },
        {
            label: 'Licence',
            step: 1,
            text: [
                form.values.dmwLicenseNumber.trim(),
                form.values.headquartersCity.trim() &&
                    `HQ ${form.values.headquartersCity.trim()}`,
                form.values.yearEstablished.trim() &&
                    `Est. ${form.values.yearEstablished.trim()}`,
                form.values.agencySize.trim(),
            ]
                .filter(Boolean)
                .join(' · '),
        },
        {
            label: 'Contact',
            step: 2,
            text: [
                form.values.publicEmail.trim(),
                form.values.publicPhone.trim().split(' ').length > 1
                    ? form.values.publicPhone.trim()
                    : '',
                form.values.websiteUrl.trim(),
                (() => {
                    const count = [
                        form.values.facebookUrl,
                        form.values.instagramUrl,
                        form.values.xUrl,
                    ].filter((value) => value.trim() !== '').length;

                    return count > 0
                        ? `${count} social ${count === 1 ? 'page' : 'pages'}`
                        : '';
                })(),
            ]
                .filter(Boolean)
                .join(' · '),
        },
    ];

    function chooseTier(seats: number | null) {
        clearError('agencyUserLimit');
        setCustomSeats(seats === null);

        if (seats !== null) {
            form.setValue('agencyUserLimit', String(seats));
        }
    }

    const values = form.values;
    const current = editing ? EDIT_STEPS[step - 1] : STEPS[step - 1];
    const initials =
        values.agencyName
            .trim()
            .split(/\s+/)
            .filter(Boolean)
            .slice(0, 2)
            .map((word) => word[0])
            .join('')
            .toUpperCase() || 'AG';
    const filled = (value: string) => value.trim() !== '';
    const phoneSet = values.publicPhone.trim().split(' ').length > 1;
    const socialsCount = [
        values.facebookUrl,
        values.instagramUrl,
        values.xUrl,
    ].filter(filled).length;
    const checklist: { label: string; done: boolean }[][] = [
        [
            { label: 'Agency name', done: filled(values.agencyName) },
            { label: 'Slug', done: filled(values.slug) },
            { label: 'Pathway', done: true },
            {
                label: 'DMW licence number',
                done: filled(values.dmwLicenseNumber),
            },
            {
                label: 'Headquarters city',
                done: filled(values.headquartersCity),
            },
        ],
        [
            { label: 'Public email', done: filled(values.publicEmail) },
            { label: 'Public phone', done: phoneSet },
            { label: 'Public address', done: filled(values.publicAddress) },
            { label: 'Website', done: filled(values.websiteUrl) },
            { label: 'Social pages', done: socialsCount > 0 },
            { label: 'About', done: filled(values.about) },
        ],
        [
            { label: 'Admin name', done: filled(values.adminName) },
            { label: 'Admin email', done: filled(values.adminEmail) },
            {
                label: 'Staff seats',
                done: Number(values.agencyUserLimit) >= 1,
            },
            {
                label: 'Licence verified (optional)',
                done: values.licenceVerified,
            },
        ],
    ];
    const items =
        editing && step === 3
            ? checklist[2].filter((item) => item.label === 'Staff seats')
            : checklist[step - 1];
    const requiredItems = step === 3 && !editing ? items.slice(0, 3) : items;
    const doneCount = requiredItems.filter((item) => item.done).length;
    const progress =
        step === 2
            ? items.filter((item) => item.done).length / items.length
            : doneCount / requiredItems.length;
    const seatTier = customSeats
        ? 'custom'
        : (SEAT_TIERS.find(
              (tier) => String(tier.seats) === values.agencyUserLimit,
          )?.id ?? 'custom');

    function setField(key: StringKey, value: string) {
        clearError(key);
        form.setValue(key, value);
    }

    return (
        <>
            <Head title={editing ? 'Edit agency' : 'Add agency'} />

            <DashboardPage>
                <PageHeader
                    title={editing ? 'Edit agency' : 'Add agency'}
                    subtitle={
                        editing
                            ? `${agency.agencyName}: identity, contact and staff seats.`
                            : 'Identity, contact, then the admin who runs it.'
                    }
                />

                <div data-testid="agency-create-steps">
                    <StepBar
                        steps={STEPS.map((entry) => entry.title)}
                        current={step - 1}
                        reachable={reached - 1}
                        onSelect={(index) => setStep(index + 1)}
                    />
                </div>

                <div className="flex flex-wrap items-start gap-5">
                    <div className="flex min-w-0 flex-[3_1_560px] flex-col gap-4">
                        <section
                            aria-labelledby="agency-step-title"
                            className="rounded-xl border border-[#DBE3E5] bg-white p-6"
                        >
                            <h2
                                id="agency-step-title"
                                className="font-serif text-[22px] font-extrabold text-[#102A43]"
                            >
                                {current.title}
                            </h2>
                            <p className="mt-1 text-[15px] text-[#3E5466]">
                                {current.description}
                            </p>

                            {step === 1 && (
                                <div className="mt-5 flex flex-col gap-5">
                                    <AgencyLogoField
                                        initials={initials}
                                        file={logo}
                                        onChange={(file) => {
                                            setLogo(file);
                                            setLogoError(undefined);
                                        }}
                                        error={logoError}
                                    />

                                    <Field
                                        id="agency-name"
                                        label="Agency name"
                                        error={errors.agencyName}
                                    >
                                        <input
                                            id="agency-name"
                                            className={inputClass}
                                            value={values.agencyName}
                                            onChange={(event) =>
                                                updateName(event.target.value)
                                            }
                                            placeholder="e.g. Pacific Crew Management"
                                            aria-invalid={
                                                errors.agencyName
                                                    ? true
                                                    : undefined
                                            }
                                            data-testid="input-agency-name"
                                        />
                                    </Field>

                                    <Field
                                        id="agency-slug"
                                        label="Slug"
                                        hint="Filled from the name. Used in the Agency’s public link."
                                        error={errors.slug}
                                    >
                                        <div className="flex h-[52px] overflow-hidden rounded-lg border border-[#C9D3D8] bg-white focus-within:border-[#379F9A] focus-within:outline-3 focus-within:outline-[#A9DDD8]">
                                            <span className="flex items-center border-r border-[#DBE3E5] bg-[#F4F7F8] px-3 font-mono text-[13px] whitespace-nowrap text-[#5D7180]">
                                                opapjobs.ph/agencies/
                                            </span>
                                            <input
                                                placeholder="e.g. pacific-crew-management"
                                                id="agency-slug"
                                                className="min-w-0 flex-1 px-3.5 font-mono text-[15px]! font-bold! text-[#17334B] outline-none"
                                                value={values.slug}
                                                onChange={(event) => {
                                                    setSlugEdited(true);
                                                    setField(
                                                        'slug',
                                                        slugInput(
                                                            event.target.value,
                                                        ),
                                                    );
                                                }}
                                                aria-invalid={
                                                    errors.slug
                                                        ? true
                                                        : undefined
                                                }
                                                data-testid="input-agency-slug"
                                            />
                                        </div>
                                    </Field>

                                    <fieldset className="flex flex-col gap-2">
                                        <legend
                                            className={cn(labelClass, 'mb-2')}
                                        >
                                            Pathway
                                        </legend>
                                        <div
                                            className="flex flex-wrap gap-3"
                                            data-testid="segmented-agency-pathway"
                                        >
                                            {PATHWAYS.map((option) => {
                                                const selected =
                                                    values.pathway ===
                                                    option.value;
                                                const Icon = option.icon;

                                                return (
                                                    <button
                                                        key={option.value}
                                                        type="button"
                                                        aria-pressed={selected}
                                                        disabled={
                                                            pathwayLocked &&
                                                            !selected
                                                        }
                                                        onClick={() =>
                                                            form.setValue(
                                                                'pathway',
                                                                option.value,
                                                            )
                                                        }
                                                        className={cn(
                                                            'flex flex-[1_1_200px] cursor-pointer items-start gap-3 rounded-[10px] border-2 p-4 text-left text-[#17334B] disabled:cursor-not-allowed disabled:opacity-50',
                                                            selected
                                                                ? 'border-[#379F9A] bg-[#EEF8F7]'
                                                                : 'border-[#DBE3E5] bg-white hover:border-[#9FB4BC]',
                                                        )}
                                                    >
                                                        <Icon
                                                            className="mt-0.5 size-6 shrink-0 text-[#3E5466]"
                                                            strokeWidth={1.6}
                                                            aria-hidden="true"
                                                        />
                                                        <span className="flex-1">
                                                            <b className="block text-base">
                                                                {option.label}
                                                            </b>
                                                            <span
                                                                className={
                                                                    hintClass
                                                                }
                                                            >
                                                                {option.hint}
                                                            </span>
                                                        </span>
                                                        {selected && (
                                                            <CircleCheck
                                                                className="size-5 shrink-0 fill-[#379F9A] text-white"
                                                                aria-hidden="true"
                                                            />
                                                        )}
                                                    </button>
                                                );
                                            })}
                                        </div>
                                        <span className="flex items-start gap-2 rounded-lg bg-[#FDF5E3] px-3 py-2.5 text-sm text-[#7A4E08]">
                                            <TriangleAlert
                                                className="mt-0.5 size-4 shrink-0"
                                                strokeWidth={1.8}
                                                aria-hidden="true"
                                            />
                                            Locked once the Agency has job
                                            posts.
                                        </span>
                                    </fieldset>

                                    <div className="grid gap-5 sm:grid-cols-2">
                                        <Field
                                            id="agency-licence"
                                            label="DMW licence number"
                                            hint="Must be unique."
                                            error={errors.dmwLicenseNumber}
                                        >
                                            <input
                                                id="agency-licence"
                                                className={inputClass}
                                                value={values.dmwLicenseNumber}
                                                onChange={(event) =>
                                                    setField(
                                                        'dmwLicenseNumber',
                                                        event.target.value,
                                                    )
                                                }
                                                placeholder="e.g. DMW-123-LB-031526-R"
                                                aria-invalid={
                                                    errors.dmwLicenseNumber
                                                        ? true
                                                        : undefined
                                                }
                                                data-testid="input-agency-licence"
                                            />
                                        </Field>
                                        <Field
                                            id="agency-city"
                                            label="Headquarters city"
                                            error={errors.headquartersCity}
                                        >
                                            <input
                                                id="agency-city"
                                                className={inputClass}
                                                value={values.headquartersCity}
                                                onChange={(event) =>
                                                    setField(
                                                        'headquartersCity',
                                                        event.target.value,
                                                    )
                                                }
                                                placeholder="e.g. Makati City"
                                                aria-invalid={
                                                    errors.headquartersCity
                                                        ? true
                                                        : undefined
                                                }
                                                data-testid="input-agency-city"
                                            />
                                        </Field>
                                        <Field
                                            id="agency-established"
                                            label="Year established"
                                            optional
                                            error={errors.yearEstablished}
                                        >
                                            <input
                                                id="agency-established"
                                                className={inputClass}
                                                inputMode="numeric"
                                                value={values.yearEstablished}
                                                onChange={(event) =>
                                                    setField(
                                                        'yearEstablished',
                                                        event.target.value,
                                                    )
                                                }
                                                placeholder="e.g. 1998"
                                                aria-invalid={
                                                    errors.yearEstablished
                                                        ? true
                                                        : undefined
                                                }
                                                data-testid="input-agency-established"
                                            />
                                        </Field>
                                        <Field
                                            id="agency-size"
                                            label="Agency size"
                                            optional
                                            hint="Free text, as the Agency describes itself."
                                            error={errors.agencySize}
                                        >
                                            <input
                                                id="agency-size"
                                                className={inputClass}
                                                maxLength={60}
                                                value={values.agencySize}
                                                onChange={(event) =>
                                                    setField(
                                                        'agencySize',
                                                        event.target.value,
                                                    )
                                                }
                                                placeholder="e.g. Medium agency"
                                                data-testid="input-agency-size"
                                            />
                                        </Field>
                                    </div>
                                </div>
                            )}

                            {step === 2 && (
                                <div className="mt-5 flex flex-col gap-5">
                                    <p className={hintClass}>
                                        All optional. Shown on the Agency’s
                                        public page.
                                    </p>
                                    <div className="grid gap-5 sm:grid-cols-2">
                                        <Field
                                            id="agency-email"
                                            label="Public email"
                                            error={errors.publicEmail}
                                        >
                                            <input
                                                id="agency-email"
                                                type="email"
                                                className={inputClass}
                                                value={values.publicEmail}
                                                onChange={(event) =>
                                                    setField(
                                                        'publicEmail',
                                                        event.target.value,
                                                    )
                                                }
                                                placeholder="e.g. hiring@agency.ph"
                                                aria-invalid={
                                                    errors.publicEmail
                                                        ? true
                                                        : undefined
                                                }
                                                data-testid="input-agency-email"
                                            />
                                        </Field>
                                        <div className="flex min-w-0 flex-col gap-2">
                                            <span
                                                id="agency-phone-label"
                                                className={labelClass}
                                            >
                                                Public phone
                                            </span>
                                            <FlagPhoneField
                                                value={values.publicPhone}
                                                onChange={(value) =>
                                                    setField(
                                                        'publicPhone',
                                                        value,
                                                    )
                                                }
                                                labelledBy="agency-phone-label"
                                                testIdPrefix="agency-phone"
                                            />
                                            {errors.publicPhone && (
                                                <p
                                                    role="alert"
                                                    className="text-sm font-medium text-[#C4373C]"
                                                >
                                                    {errors.publicPhone}
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                    <Field
                                        id="agency-address"
                                        label="Public address"
                                        error={errors.publicAddress}
                                    >
                                        <input
                                            id="agency-address"
                                            className={inputClass}
                                            maxLength={255}
                                            value={values.publicAddress}
                                            onChange={(event) =>
                                                setField(
                                                    'publicAddress',
                                                    event.target.value,
                                                )
                                            }
                                            placeholder="e.g. 3F Pacific Tower, 1200 Roxas Blvd, Manila"
                                            data-testid="input-agency-address"
                                        />
                                    </Field>
                                    <Field
                                        id="agency-website"
                                        label="Website"
                                        error={errors.websiteUrl}
                                    >
                                        <input
                                            id="agency-website"
                                            className={inputClass}
                                            value={values.websiteUrl}
                                            onChange={(event) =>
                                                setField(
                                                    'websiteUrl',
                                                    event.target.value,
                                                )
                                            }
                                            placeholder="agency.ph"
                                            aria-invalid={
                                                errors.websiteUrl
                                                    ? true
                                                    : undefined
                                            }
                                            data-testid="input-agency-website"
                                        />
                                    </Field>
                                    <fieldset className="flex flex-col gap-2">
                                        <legend
                                            className={cn(labelClass, 'mb-2')}
                                        >
                                            Social pages
                                        </legend>
                                        <div className="grid gap-4 sm:grid-cols-3">
                                            {SOCIALS.map((social) => (
                                                <Field
                                                    key={social.key}
                                                    id={`agency-${social.testId}`}
                                                    label={social.label}
                                                    error={errors[social.key]}
                                                >
                                                    <input
                                                        id={`agency-${social.testId}`}
                                                        className={inputClass}
                                                        value={
                                                            values[social.key]
                                                        }
                                                        onChange={(event) =>
                                                            setField(
                                                                social.key,
                                                                event.target
                                                                    .value,
                                                            )
                                                        }
                                                        placeholder={
                                                            social.placeholder
                                                        }
                                                        aria-invalid={
                                                            errors[social.key]
                                                                ? true
                                                                : undefined
                                                        }
                                                        data-testid={`input-agency-${social.testId}`}
                                                    />
                                                </Field>
                                            ))}
                                        </div>
                                        <span className={hintClass}>
                                            Full web address. Saved with
                                            https:// if left off.
                                        </span>
                                    </fieldset>
                                    <Field
                                        id="agency-about"
                                        label="About"
                                        hint="Plain text. Applicants read this before they apply."
                                        error={errors.about}
                                    >
                                        <textarea
                                            id="agency-about"
                                            rows={5}
                                            className={cn(
                                                inputClass,
                                                'h-auto min-h-32 py-3',
                                            )}
                                            value={values.about}
                                            onChange={(event) =>
                                                setField(
                                                    'about',
                                                    event.target.value,
                                                )
                                            }
                                            placeholder="What the Agency does, where it places workers, how long it has run."
                                            aria-invalid={
                                                errors.about ? true : undefined
                                            }
                                            data-testid="input-agency-about"
                                        />
                                    </Field>
                                </div>
                            )}

                            {step === 3 && (
                                <div className="mt-5 flex flex-col gap-5">
                                    {!editing && (
                                        <div className="grid gap-5 sm:grid-cols-2">
                                            <Field
                                                id="agency-admin-name"
                                                label="Admin full name"
                                                error={errors.adminName}
                                            >
                                                <input
                                                    placeholder="e.g. Maria Santos"
                                                    id="agency-admin-name"
                                                    className={inputClass}
                                                    value={values.adminName}
                                                    onChange={(event) =>
                                                        setField(
                                                            'adminName',
                                                            event.target.value,
                                                        )
                                                    }
                                                    aria-invalid={
                                                        errors.adminName
                                                            ? true
                                                            : undefined
                                                    }
                                                    data-testid="input-agency-admin-name"
                                                />
                                            </Field>
                                            <Field
                                                id="agency-admin-email"
                                                label="Admin email"
                                                hint="They verify this email the first time they sign in."
                                                error={errors.adminEmail}
                                            >
                                                <input
                                                    placeholder="e.g. admin@agency.com"
                                                    id="agency-admin-email"
                                                    type="email"
                                                    className={inputClass}
                                                    value={values.adminEmail}
                                                    onChange={(event) =>
                                                        setField(
                                                            'adminEmail',
                                                            event.target.value,
                                                        )
                                                    }
                                                    aria-invalid={
                                                        errors.adminEmail
                                                            ? true
                                                            : undefined
                                                    }
                                                    data-testid="input-agency-admin-email"
                                                />
                                            </Field>
                                            <Field
                                                id="agency-admin-password"
                                                label="Default password"
                                                hint="Give this to the admin. They choose their own after verifying."
                                            >
                                                <input
                                                    id="agency-admin-password"
                                                    className={inputClass}
                                                    value={defaultPassword}
                                                    readOnly
                                                    data-testid="input-agency-admin-password"
                                                />
                                            </Field>
                                        </div>
                                    )}

                                    <fieldset className="flex flex-col gap-3">
                                        <legend className={labelClass}>
                                            Seat plan
                                        </legend>
                                        <span className={hintClass}>
                                            Pick the tier that fits the Agency’s
                                            size, or set your own number. The
                                            admin’s own seat isn’t counted.
                                        </span>
                                        <div
                                            role="radiogroup"
                                            aria-label="Seat plan"
                                            className="grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-3"
                                        >
                                            {SEAT_TIERS.map((tier) => {
                                                const selected =
                                                    seatTier === tier.id;

                                                return (
                                                    <button
                                                        key={tier.id}
                                                        type="button"
                                                        role="radio"
                                                        aria-checked={selected}
                                                        onClick={() =>
                                                            chooseTier(
                                                                tier.seats,
                                                            )
                                                        }
                                                        data-testid={`seat-tier-${tier.id}`}
                                                        className={cn(
                                                            'relative flex cursor-pointer flex-col items-start rounded-[10px] border-2 px-3.5 py-3 text-left text-[#17334B]',
                                                            selected
                                                                ? 'border-[#1F6F66] bg-[#EEF8F7]'
                                                                : 'border-[#DBE3E5] bg-white hover:border-[#9FB4BC]',
                                                        )}
                                                    >
                                                        <span
                                                            aria-hidden="true"
                                                            className={cn(
                                                                'absolute top-3 right-3 size-[18px] rounded-full border-2 bg-white',
                                                                selected
                                                                    ? 'border-[5px] border-[#1F6F66]'
                                                                    : 'border-[#9FB4BC]',
                                                            )}
                                                        />
                                                        <b className="text-[15px]">
                                                            {tier.label}
                                                        </b>
                                                        <span className="font-serif text-2xl font-extrabold text-[#102A43]">
                                                            {tier.seats === null
                                                                ? 'Any'
                                                                : `${tier.seats} seats`}
                                                        </span>
                                                        <span className="text-[13px] text-[#5D7180]">
                                                            {tier.hint}
                                                        </span>
                                                        {tier.isDefault && (
                                                            <span className="mt-1 rounded-full bg-[#FDF1DE] px-2 py-px text-[11px] font-bold tracking-[0.04em] text-[#8A5308]">
                                                                DEFAULT
                                                            </span>
                                                        )}
                                                    </button>
                                                );
                                            })}
                                        </div>
                                        {seatTier === 'custom' && (
                                            <Field
                                                id="agency-seats"
                                                label="Staff seats"
                                                error={errors.agencyUserLimit}
                                            >
                                                <input
                                                    placeholder="e.g. 5"
                                                    id="agency-seats"
                                                    className={cn(
                                                        inputClass,
                                                        'max-w-48',
                                                    )}
                                                    inputMode="numeric"
                                                    value={
                                                        values.agencyUserLimit
                                                    }
                                                    onChange={(event) =>
                                                        setField(
                                                            'agencyUserLimit',
                                                            event.target.value,
                                                        )
                                                    }
                                                    aria-invalid={
                                                        errors.agencyUserLimit
                                                            ? true
                                                            : undefined
                                                    }
                                                    data-testid="input-agency-seats"
                                                />
                                            </Field>
                                        )}
                                        <span className="flex items-center gap-2 text-[15px] text-[#3E5466]">
                                            <Users
                                                className="size-[18px] shrink-0 text-[#1F6F66]"
                                                strokeWidth={1.8}
                                                aria-hidden="true"
                                            />
                                            <span>
                                                <b className="text-[#102A43]">
                                                    {SEAT_TIERS.find(
                                                        (tier) =>
                                                            tier.id ===
                                                            seatTier,
                                                    )?.label ?? 'Custom'}
                                                </b>{' '}
                                                ·{' '}
                                                {values.agencyUserLimit || '0'}{' '}
                                                staff seats + 1 admin. You can
                                                change the plan later from
                                                Agency detail.
                                            </span>
                                        </span>
                                    </fieldset>

                                    {!editing && (
                                        <>
                                            <label className="flex cursor-pointer items-start gap-3.5 rounded-[10px] border border-[#F1D9A6] bg-[#FDF8EC] p-4">
                                                <input
                                                    type="checkbox"
                                                    className="mt-1 size-[22px] shrink-0 accent-[#1F6F66]"
                                                    checked={
                                                        values.licenceVerified
                                                    }
                                                    onChange={(event) =>
                                                        form.setValue(
                                                            'licenceVerified',
                                                            event.target
                                                                .checked,
                                                        )
                                                    }
                                                    data-testid="checkbox-agency-verified"
                                                />
                                                <span>
                                                    <b className="block text-base text-[#102A43]">
                                                        Licence verified
                                                    </b>
                                                    <span className={hintClass}>
                                                        Tick only after checking
                                                        the licence against DMW
                                                        records. Shows a
                                                        Verified badge.
                                                    </span>
                                                </span>
                                            </label>

                                            <div className="flex items-center gap-3.5 rounded-[10px] border border-[#DBE3E5] p-4">
                                                <button
                                                    type="button"
                                                    role="switch"
                                                    aria-checked={
                                                        values.activeOnCreate
                                                    }
                                                    aria-labelledby="agency-active-label"
                                                    onClick={() =>
                                                        form.setValue(
                                                            'activeOnCreate',
                                                            !values.activeOnCreate,
                                                        )
                                                    }
                                                    data-testid="switch-agency-active"
                                                    className={cn(
                                                        'relative h-[30px] w-[52px] shrink-0 cursor-pointer rounded-full transition-colors',
                                                        values.activeOnCreate
                                                            ? 'bg-[#379F9A]'
                                                            : 'bg-[#C9D3D8]',
                                                    )}
                                                >
                                                    <span
                                                        className={cn(
                                                            'absolute top-[3px] size-6 rounded-full bg-white transition-[left]',
                                                            values.activeOnCreate
                                                                ? 'left-[25px]'
                                                                : 'left-[3px]',
                                                        )}
                                                    />
                                                </button>
                                                <span>
                                                    <b
                                                        id="agency-active-label"
                                                        className="block text-base text-[#102A43]"
                                                    >
                                                        Active on create
                                                    </b>
                                                    <span className={hintClass}>
                                                        Off creates it
                                                        suspended: it stays off
                                                        the public site and its
                                                        staff can’t post jobs.
                                                    </span>
                                                </span>
                                            </div>
                                        </>
                                    )}

                                    <div className="rounded-[10px] border border-[#DBE3E5] bg-[#F9FBFB] px-[18px] py-3.5">
                                        <b className="mb-1 block text-base text-[#102A43]">
                                            {editing
                                                ? 'Check before saving'
                                                : 'Check before creating'}
                                        </b>
                                        <dl>
                                            {summaryRows.map((row) => (
                                                <div
                                                    key={row.label}
                                                    className="flex items-baseline gap-3 border-b border-[#EEF2F4] py-2.5 text-[15px] last:border-b-0"
                                                >
                                                    <dt className="w-[110px] shrink-0 text-[#5D7180]">
                                                        {row.label}
                                                    </dt>
                                                    <dd className="flex-1 wrap-anywhere text-[#17334B]">
                                                        {row.text ||
                                                            'Nothing added'}
                                                    </dd>
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setStep(row.step)
                                                        }
                                                        className="cursor-pointer text-[15px]! font-semibold! text-[#1F6F66] underline hover:text-[#102A43]"
                                                    >
                                                        Edit
                                                    </button>
                                                </div>
                                            ))}
                                        </dl>
                                    </div>
                                </div>
                            )}
                        </section>

                        {STEPS.slice(step).map((entry, offset) => (
                            <section
                                key={entry.title}
                                className="flex items-center gap-4 rounded-xl border border-[#DBE3E5] bg-white px-6 py-[18px]"
                            >
                                <span className="flex size-8 shrink-0 items-center justify-center rounded-full border-2 border-[#C9D3D8] text-[15px] font-bold text-[#5D7180]">
                                    {step + offset + 1}
                                </span>
                                <span className="flex-1">
                                    <b className="block font-serif text-[17px] text-[#102A43]">
                                        {entry.title}
                                    </b>
                                    <span className="text-[15px] text-[#3E5466]">
                                        {entry.summary}
                                    </span>
                                </span>
                                <span className="text-sm font-semibold text-[#3E5466]">
                                    {offset === 0
                                        ? 'Next'
                                        : `After ${STEPS[step + offset - 1].title}`}
                                </span>
                            </section>
                        ))}
                    </div>

                    <aside className="sticky top-4 flex min-w-0 flex-[1_1_300px] flex-col gap-4">
                        <section className="rounded-xl border border-[#DBE3E5] bg-white p-5">
                            <span className="font-mono text-[11px] font-bold tracking-[0.1em] text-[#5D7180]">
                                PREVIEW · WHAT APPLICANTS SEE
                            </span>
                            <div className="mt-3 rounded-[10px] border border-[#DBE3E5] p-4">
                                <div className="flex items-center gap-3">
                                    {logoPreview ? (
                                        <img
                                            src={logoPreview}
                                            alt=""
                                            className="size-[52px] rounded-[10px] border border-[#DBE3E5] bg-white object-contain p-0.5"
                                        />
                                    ) : (
                                        <span
                                            aria-hidden="true"
                                            className="flex size-[52px] shrink-0 items-center justify-center rounded-[10px] bg-[#183B56] font-serif text-lg font-extrabold text-[#F3B344]"
                                        >
                                            {initials}
                                        </span>
                                    )}
                                    <span className="min-w-0">
                                        <b className="block font-serif text-[17px] text-[#102A43]">
                                            {values.agencyName.trim() ||
                                                'Agency name'}
                                        </b>
                                        <span className="text-sm text-[#5D7180]">
                                            {values.headquartersCity.trim() ||
                                                'City not set'}
                                        </span>
                                    </span>
                                </div>
                                <div className="mt-3 flex flex-wrap gap-1.5">
                                    <span className="rounded-[5px] bg-[#D9EEEB] px-2 py-0.5 text-[13px] font-semibold text-[#1F6F66]">
                                        {values.pathway === 'landbased'
                                            ? 'Landbased'
                                            : 'Seabased'}
                                    </span>
                                    <span className="rounded-[5px] bg-[#EEF1F3] px-2 py-0.5 text-[13px] font-semibold text-[#3E5466]">
                                        {(
                                            agency
                                                ? agency.verifiedAt !== null
                                                : values.licenceVerified
                                        )
                                            ? 'Verified'
                                            : 'Licence pending'}
                                    </span>
                                </div>
                                {(filled(values.publicEmail) || phoneSet) && (
                                    <p className="mt-3 text-sm leading-[1.7] text-[#3E5466]">
                                        {values.publicEmail.trim()}
                                        {filled(values.publicEmail) &&
                                            phoneSet && <br />}
                                        {phoneSet && values.publicPhone.trim()}
                                    </p>
                                )}
                                <div className="mt-3 flex justify-between border-t border-[#EEF2F4] pt-3 text-sm text-[#3E5466]">
                                    <span>0 open jobs</span>
                                    <span>No reviews yet</span>
                                </div>
                            </div>
                        </section>

                        <section className="rounded-xl border border-[#DBE3E5] bg-white p-5">
                            <div className="flex items-center justify-between">
                                <h2 className="font-serif text-lg font-bold text-[#102A43]">
                                    Step {step} checklist
                                </h2>
                                <b className="text-[15px] text-[#102A43]">
                                    {step === 2
                                        ? 'Optional'
                                        : `${doneCount} / ${requiredItems.length}`}
                                </b>
                            </div>
                            <div className="mt-3 h-1.5 rounded bg-[#EEF2F4]">
                                <div
                                    className="h-full rounded bg-[#379F9A]"
                                    style={{
                                        width: `${Math.round(progress * 100)}%`,
                                    }}
                                />
                            </div>
                            <ul className="mt-2">
                                {items.map((item) => (
                                    <li
                                        key={item.label}
                                        className="flex min-h-11 items-center gap-2.5 border-b border-[#EEF2F4] text-[15px] text-[#17334B]"
                                    >
                                        <span
                                            aria-hidden="true"
                                            className={cn(
                                                'flex size-6 shrink-0 items-center justify-center rounded-full text-[13px] font-bold',
                                                item.done
                                                    ? 'bg-[#E2F3EA] text-[#1F7A4D]'
                                                    : 'border-2 border-[#C9D3D8]',
                                            )}
                                        >
                                            {item.done ? '✓' : ''}
                                        </span>
                                        {item.label}
                                        <span className="sr-only">
                                            {item.done ? ' (done)' : ' (to do)'}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        </section>

                        <section className="flex min-h-[340px] flex-col rounded-xl border border-[#DBE3E5] bg-[#F4F7F8] p-5">
                            <h2 className="font-serif text-lg font-bold text-[#102A43]">
                                {current.tip.title}
                            </h2>
                            <ul className="mt-2 flex-1 list-disc pl-5 text-[15px] leading-[2] text-[#17334B]">
                                {current.tip.items.map((line) => (
                                    <li key={line}>{line}</li>
                                ))}
                            </ul>
                            <p className="mt-4 border-t border-[#DBE3E5] pt-3 text-sm text-[#5D7180]">
                                {current.tip.footer}
                            </p>
                        </section>
                    </aside>
                </div>

                <div className="sticky bottom-0 z-10 -mx-[clamp(16px,2.4vw,32px)] flex flex-wrap items-center justify-between gap-3 border-t border-[#DBE3E5] bg-white px-[clamp(16px,2.4vw,32px)] py-3.5">
                    <div className="flex items-center gap-2">
                        <Button asChild variant="ghost" size="lg">
                            <Link
                                href={
                                    agency
                                        ? agencyShow(agency.id)
                                        : system.agencies()
                                }
                                data-testid="button-agency-create-cancel"
                            >
                                Cancel
                            </Link>
                        </Button>
                        {step > 1 && (
                            <Button
                                variant="secondary"
                                size="lg"
                                type="button"
                                onClick={() => setStep(step - 1)}
                                data-testid="button-agency-create-back"
                            >
                                <ChevronLeft
                                    className="size-4"
                                    strokeWidth={2}
                                    aria-hidden="true"
                                />
                                Back
                            </Button>
                        )}
                    </div>
                    <div className="flex items-center gap-4">
                        <span className="text-[15px] text-[#5D7180]">
                            {step < 3
                                ? `Next: ${STEPS[step].title}`
                                : editing
                                  ? 'Updates the Agency page'
                                  : 'Creates the Agency and its admin'}
                        </span>
                        <Button
                            variant="primary"
                            size="lg"
                            type="button"
                            onClick={step < 3 ? () => goTo(step + 1) : submit}
                            disabled={saving}
                            data-testid={
                                step < 3
                                    ? 'button-agency-create-next'
                                    : 'button-agency-create-submit'
                            }
                        >
                            {step < 3
                                ? 'Continue'
                                : editing
                                  ? 'Save changes'
                                  : 'Create agency'}
                            <ChevronRight
                                className="size-4"
                                strokeWidth={2.2}
                                aria-hidden="true"
                            />
                        </Button>
                    </div>
                </div>
            </DashboardPage>
        </>
    );
}

SystemAgencyCreate.layout = {
    breadcrumbs: [
        {
            title: 'Agencies',
            href: system.agencies(),
        },
        {
            title: 'Add agency',
            href: agencyCreate(),
        },
    ],
};
