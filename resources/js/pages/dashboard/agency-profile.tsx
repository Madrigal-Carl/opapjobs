import { Head, Link, router, usePage } from '@inertiajs/react';
import { Trash2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { useState } from 'react';
import { DashboardPage } from '@/components/dashboard/page';
import { PageHeader } from '@/components/dashboard/page-header';
import { AgencyLogo } from '@/components/site/agency-logo';
import { AgencyLogoField } from '@/components/system/agency-logo-field';
import {
    Field,
    hintClass,
    inputClass,
    labelClass,
} from '@/components/system/agency-form-field';
import { ChangeBar } from '@/components/system/change-bar';
import { Button } from '@/components/ui/button';
import { FlagPhoneField } from '@/components/ui/flag-phone-field';
import { useFormChanges } from '@/hooks/use-form-changes';
import { looksLikeUrl, withScheme } from '@/lib/format';
import { getNameInitials } from '@/lib/name-initials';
import { cn } from '@/lib/utils';
import { contact } from '@/routes';
import { show as agencyPublicPage } from '@/routes/agencies';
import { update as profileUpdate } from '@/routes/dashboard/agency-profile';

type AgencyProfile = {
    slug: string;
    agencyName: string;
    pathway: 'landbased' | 'seabased';
    dmwLicenseNumber: string;
    verifiedAt: string | null;
    agencyUserLimit: number;
    logoUrl: string | null;
    about: string | null;
    headquartersCity: string | null;
    yearEstablished: number | null;
    agencySize: string | null;
    publicEmail: string | null;
    publicPhone: string | null;
    publicAddress: string | null;
    websiteUrl: string | null;
    facebookUrl: string | null;
    instagramUrl: string | null;
    xUrl: string | null;
};

type Draft = {
    about: string;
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
};

const ABOUT_LIMIT = 2000;

const LINKS = [
    { key: 'websiteUrl', label: 'Website', placeholder: 'youragency.com' },
    {
        key: 'facebookUrl',
        label: 'Facebook',
        placeholder: 'facebook.com/youragency',
    },
    {
        key: 'instagramUrl',
        label: 'Instagram',
        placeholder: 'instagram.com/youragency',
    },
    { key: 'xUrl', label: 'X', placeholder: 'x.com/youragency' },
] as const;

const SERVER_FIELDS: Record<string, keyof Draft> = {
    about: 'about',
    headquarters_city: 'headquartersCity',
    year_established: 'yearEstablished',
    agency_size: 'agencySize',
    public_email: 'publicEmail',
    public_phone: 'publicPhone',
    public_address: 'publicAddress',
    website_url: 'websiteUrl',
    facebook_url: 'facebookUrl',
    instagram_url: 'instagramUrl',
    x_url: 'xUrl',
};

const dateFormat = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium' });

function draftFrom(agency: AgencyProfile): Draft {
    return {
        about: agency.about ?? '',
        headquartersCity: agency.headquartersCity ?? '',
        yearEstablished: agency.yearEstablished?.toString() ?? '',
        agencySize: agency.agencySize ?? '',
        publicEmail: agency.publicEmail ?? '',
        publicPhone: agency.publicPhone ?? '',
        publicAddress: agency.publicAddress ?? '',
        websiteUrl: agency.websiteUrl ?? '',
        facebookUrl: agency.facebookUrl ?? '',
        instagramUrl: agency.instagramUrl ?? '',
        xUrl: agency.xUrl ?? '',
    };
}

const optional = (value: string) => (value.trim() === '' ? null : value.trim());
const url = (value: string) =>
    looksLikeUrl(value) ? withScheme(value) : optional(value);

function Card({
    title,
    aside,
    children,
}: {
    title: ReactNode;
    aside?: ReactNode;
    children: ReactNode;
}) {
    return (
        <section className="min-w-0 rounded-xl border border-[#DBE3E5] bg-white">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DBE3E5] px-5 py-4">
                <h2 className="m-0 font-['Manrope',sans-serif] text-lg font-bold text-[#102A43]">
                    {title}
                </h2>
                {aside}
            </div>
            {children}
        </section>
    );
}

/** The agency admin's own public profile. Changes go live when saved. */
export default function AgencyProfilePage({
    agency,
    seatsUsed,
}: {
    agency: AgencyProfile;
    seatsUsed: number;
}) {
    const { agencyUnavailable } = usePage().props;
    const form = useFormChanges<Draft>(draftFrom(agency));
    const { values } = form;
    const [logo, setLogo] = useState<File | null>(null);
    const [removeLogo, setRemoveLogo] = useState(false);
    const [errors, setErrors] = useState<Partial<Record<keyof Draft, string>>>(
        {},
    );
    const [logoError, setLogoError] = useState<string | undefined>();
    const [saving, setSaving] = useState(false);

    const logoChanged = logo !== null || removeLogo;
    const changeCount = form.changedFields.length + (logoChanged ? 1 : 0);
    const shownLogo = removeLogo ? null : agency.logoUrl;
    const initials = getNameInitials(agency.agencyName);
    const pathway = agency.pathway === 'seabased' ? 'Seabased' : 'Landbased';

    function setField(key: keyof Draft, value: string) {
        form.setValue(key, value);
        setErrors((current) => ({ ...current, [key]: undefined }));
    }

    function discard() {
        form.discard();
        setLogo(null);
        setRemoveLogo(false);
        setErrors({});
        setLogoError(undefined);
    }

    function save() {
        if (values.headquartersCity.trim() === '') {
            setErrors({ headquartersCity: 'Enter your headquarters city.' });

            return;
        }

        router.post(
            profileUpdate().url,
            {
                about: optional(values.about),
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
                logo,
                remove_logo: removeLogo,
            },
            {
                forceFormData: true,
                preserveScroll: true,
                onStart: () => setSaving(true),
                onFinish: () => setSaving(false),
                onSuccess: () => {
                    form.accept();
                    setLogo(null);
                    setRemoveLogo(false);
                },
                onError: (serverErrors) => {
                    const mapped: Partial<Record<keyof Draft, string>> = {};

                    for (const [field, message] of Object.entries(
                        serverErrors,
                    )) {
                        if (SERVER_FIELDS[field]) {
                            mapped[SERVER_FIELDS[field]] = message;
                        }
                    }

                    setErrors(mapped);
                    setLogoError(serverErrors.logo);
                },
            },
        );
    }

    return (
        <>
            <Head title="Agency profile" />

            <DashboardPage>
                <PageHeader
                    title="Agency profile"
                    subtitle={
                        agencyUnavailable
                            ? 'What applicants see when your agency page is public.'
                            : 'What applicants see on your agency page.'
                    }
                    data-testid="header-agency-profile"
                />

                <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
                    <div className="flex min-w-0 flex-col gap-5">
                        <Card title="Logo">
                            <div className="flex flex-col gap-3 p-5">
                                <AgencyLogoField
                                    currentUrl={shownLogo}
                                    initials={initials}
                                    file={logo}
                                    onChange={(file) => {
                                        setLogo(file);
                                        setRemoveLogo(false);
                                        setLogoError(undefined);
                                    }}
                                    error={logoError}
                                />
                                {(logo !== null || shownLogo !== null) && (
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="lg"
                                        className="self-start text-[#B42318]"
                                        onClick={() => {
                                            setLogo(null);
                                            setRemoveLogo(
                                                agency.logoUrl !== null,
                                            );
                                        }}
                                        data-testid="button-remove-logo"
                                    >
                                        <Trash2 aria-hidden="true" />
                                        Remove logo
                                    </Button>
                                )}
                            </div>
                        </Card>

                        <Card
                            title="About your agency"
                            aside={
                                <span
                                    className={cn(
                                        'text-sm',
                                        values.about.length > ABOUT_LIMIT
                                            ? 'font-semibold text-[#B42318]'
                                            : 'text-[#5D7180]',
                                    )}
                                >
                                    {values.about.length.toLocaleString()} /{' '}
                                    {ABOUT_LIMIT.toLocaleString()}
                                </span>
                            }
                        >
                            <div className="flex flex-col gap-5 p-5">
                                <Field
                                    id="profile-about"
                                    label="About"
                                    optional
                                    hint="Short and clear. Say who you hire for and how you help applicants."
                                    error={errors.about}
                                >
                                    <textarea
                                        id="profile-about"
                                        rows={6}
                                        maxLength={ABOUT_LIMIT}
                                        className={cn(
                                            inputClass,
                                            'h-auto min-h-36 py-3 leading-[1.55]',
                                        )}
                                        value={values.about}
                                        onChange={(event) =>
                                            setField(
                                                'about',
                                                event.target.value,
                                            )
                                        }
                                        aria-invalid={
                                            errors.about ? true : undefined
                                        }
                                        data-testid="input-profile-about"
                                    />
                                </Field>
                                <div className="grid gap-5 sm:grid-cols-2">
                                    <Field
                                        id="profile-city"
                                        label="Headquarters city"
                                        error={errors.headquartersCity}
                                    >
                                        <input
                                            id="profile-city"
                                            className={inputClass}
                                            maxLength={120}
                                            value={values.headquartersCity}
                                            onChange={(event) =>
                                                setField(
                                                    'headquartersCity',
                                                    event.target.value,
                                                )
                                            }
                                            aria-invalid={
                                                errors.headquartersCity
                                                    ? true
                                                    : undefined
                                            }
                                            data-testid="input-profile-city"
                                        />
                                    </Field>
                                    <Field
                                        id="profile-established"
                                        label="Year established"
                                        optional
                                        error={errors.yearEstablished}
                                    >
                                        <input
                                            id="profile-established"
                                            className={inputClass}
                                            inputMode="numeric"
                                            maxLength={4}
                                            value={values.yearEstablished}
                                            onChange={(event) =>
                                                setField(
                                                    'yearEstablished',
                                                    event.target.value.replace(
                                                        /\D/g,
                                                        '',
                                                    ),
                                                )
                                            }
                                            aria-invalid={
                                                errors.yearEstablished
                                                    ? true
                                                    : undefined
                                            }
                                            placeholder="e.g. 2009"
                                        />
                                    </Field>
                                </div>
                                <Field
                                    id="profile-size"
                                    label="Agency size"
                                    optional
                                    error={errors.agencySize}
                                >
                                    <input
                                        id="profile-size"
                                        className={inputClass}
                                        maxLength={60}
                                        value={values.agencySize}
                                        onChange={(event) =>
                                            setField(
                                                'agencySize',
                                                event.target.value,
                                            )
                                        }
                                        placeholder="e.g. Medium agency (21–50 staff)"
                                    />
                                </Field>
                            </div>
                        </Card>

                        <Card title="Contact for applicants">
                            <div className="flex flex-col gap-5 p-5">
                                <div className="grid gap-5 sm:grid-cols-2">
                                    <Field
                                        id="profile-email"
                                        label="Public email"
                                        optional
                                        error={errors.publicEmail}
                                    >
                                        <input
                                            id="profile-email"
                                            type="email"
                                            className={inputClass}
                                            value={values.publicEmail}
                                            onChange={(event) =>
                                                setField(
                                                    'publicEmail',
                                                    event.target.value,
                                                )
                                            }
                                            aria-invalid={
                                                errors.publicEmail
                                                    ? true
                                                    : undefined
                                            }
                                        />
                                    </Field>
                                    <div className="flex min-w-0 flex-col gap-2">
                                        <span
                                            id="profile-phone-label"
                                            className={labelClass}
                                        >
                                            Public phone
                                        </span>
                                        <FlagPhoneField
                                            value={values.publicPhone}
                                            onChange={(value) =>
                                                setField('publicPhone', value)
                                            }
                                            labelledBy="profile-phone-label"
                                            testIdPrefix="profile-phone"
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
                                    id="profile-address"
                                    label="Office address"
                                    optional
                                    hint="Applicants visit here for interviews and documents."
                                    error={errors.publicAddress}
                                >
                                    <textarea
                                        id="profile-address"
                                        rows={2}
                                        maxLength={255}
                                        className={cn(
                                            inputClass,
                                            'h-auto min-h-20 py-3',
                                        )}
                                        value={values.publicAddress}
                                        onChange={(event) =>
                                            setField(
                                                'publicAddress',
                                                event.target.value,
                                            )
                                        }
                                    />
                                </Field>
                            </div>
                        </Card>

                        <Card
                            title={
                                <>
                                    Links{' '}
                                    <span className="text-[15px] font-normal text-[#5D7180]">
                                        (optional)
                                    </span>
                                </>
                            }
                        >
                            <div className="flex flex-col gap-3 p-5">
                                <div className="grid gap-5 sm:grid-cols-2">
                                    {LINKS.map((link) => (
                                        <Field
                                            key={link.key}
                                            id={`profile-${link.key}`}
                                            label={link.label}
                                            error={errors[link.key]}
                                        >
                                            <input
                                                id={`profile-${link.key}`}
                                                className={inputClass}
                                                value={values[link.key]}
                                                onChange={(event) =>
                                                    setField(
                                                        link.key,
                                                        event.target.value,
                                                    )
                                                }
                                                placeholder={link.placeholder}
                                                aria-invalid={
                                                    errors[link.key]
                                                        ? true
                                                        : undefined
                                                }
                                            />
                                        </Field>
                                    ))}
                                </div>
                                <span className={hintClass}>
                                    Full web address. Saved with https:// if
                                    left off.
                                </span>
                            </div>
                        </Card>

                        <ChangeBar
                            count={changeCount}
                            saving={saving}
                            onDiscard={discard}
                            onSave={save}
                            data-testid="change-bar-agency-profile"
                        />
                    </div>

                    <div className="flex min-w-0 flex-col gap-5">
                        <Card title="How applicants see it">
                            <div className="flex flex-col gap-3 p-5">
                                <div className="flex items-center gap-3">
                                    {shownLogo ? (
                                        <AgencyLogo
                                            logoUrl={shownLogo}
                                            name={agency.agencyName}
                                            className="size-14 rounded-xl border border-[#DBE3E5] bg-white object-contain p-1"
                                        />
                                    ) : (
                                        <span
                                            aria-hidden="true"
                                            className="flex size-14 flex-none items-center justify-center rounded-xl bg-[#183B56] font-serif text-xl font-extrabold text-[#F3B344]"
                                        >
                                            {initials}
                                        </span>
                                    )}
                                    <span className="flex min-w-0 flex-col">
                                        <b className="text-base text-[#102A43]">
                                            {agency.agencyName}
                                        </b>
                                        <span className="text-sm text-[#5D7180]">
                                            {[
                                                values.headquartersCity.trim(),
                                                values.yearEstablished &&
                                                    `Since ${values.yearEstablished}`,
                                            ]
                                                .filter(Boolean)
                                                .join(' · ')}
                                        </span>
                                    </span>
                                </div>
                                <div className="flex flex-wrap gap-2">
                                    <span
                                        className={cn(
                                            'rounded-full px-2.5 py-1 text-[13px] font-semibold',
                                            agency.verifiedAt
                                                ? 'bg-[#E2F3EA] text-[#1F7A4D]'
                                                : 'bg-[#FDF3DC] text-[#8A5A00]',
                                        )}
                                    >
                                        {agency.verifiedAt
                                            ? 'DMW verified'
                                            : 'Licence not verified'}
                                    </span>
                                    <span className="rounded-full bg-[#E8EEF3] px-2.5 py-1 text-[13px] font-semibold text-[#183B56]">
                                        {pathway}
                                    </span>
                                </div>
                                {values.about.trim() && (
                                    <p className="m-0 line-clamp-4 text-[15px] text-[#3E5466]">
                                        {values.about}
                                    </p>
                                )}
                                <p className={cn(hintClass, 'm-0')}>
                                    {agencyUnavailable ? (
                                        'Your public page is hidden while your agency is suspended or archived. You cannot save changes until it is active again.'
                                    ) : (
                                        <>
                                            Updates show on your{' '}
                                            <Link
                                                href={agencyPublicPage(
                                                    agency.slug,
                                                )}
                                                className="font-semibold text-[#1F6F66] underline-offset-4 hover:underline"
                                            >
                                                public page
                                            </Link>{' '}
                                            as soon as you save.
                                        </>
                                    )}
                                </p>
                            </div>
                        </Card>

                        <Card title="Set by OPAP">
                            <dl className="m-0 grid grid-cols-[minmax(110px,140px)_1fr] px-5 pt-1 pb-2 [&>dd]:m-0 [&>dd]:border-b [&>dd]:border-[#EEF2F4] [&>dd]:py-3 [&>dd]:text-base [&>dd]:break-words [&>dd]:text-[#17334B] [&>dd:last-of-type]:border-0 [&>dt]:border-b [&>dt]:border-[#EEF2F4] [&>dt]:py-3 [&>dt]:text-sm [&>dt]:text-[#5D7180] [&>dt:last-of-type]:border-0">
                                <dt>Agency name</dt>
                                <dd>{agency.agencyName}</dd>
                                <dt>DMW licence</dt>
                                <dd>
                                    {agency.dmwLicenseNumber}
                                    <br />
                                    <span
                                        className={cn(
                                            'text-sm font-semibold',
                                            agency.verifiedAt
                                                ? 'text-[#1F7A4D]'
                                                : 'text-[#8A5A00]',
                                        )}
                                    >
                                        {agency.verifiedAt
                                            ? `Verified ${dateFormat.format(new Date(agency.verifiedAt))}`
                                            : 'Not verified'}
                                    </span>
                                </dd>
                                <dt>Pathway</dt>
                                <dd>{pathway}</dd>
                                <dt>Staff seats</dt>
                                <dd>
                                    {seatsUsed} of {agency.agencyUserLimit} used
                                </dd>
                            </dl>
                            <p className={cn(hintClass, 'm-0 px-5 pb-4')}>
                                Need to change these?{' '}
                                <Link
                                    href={contact()}
                                    className="font-semibold text-[#1F6F66] underline-offset-4 hover:underline"
                                >
                                    Message OPAP
                                </Link>
                            </p>
                        </Card>
                    </div>
                </div>
            </DashboardPage>
        </>
    );
}
