import { useState } from 'react';
import {
    EntitySheet,
    SheetSaveActions,
} from '@/components/system/entity-sheet';
import {
    ModalChoice,
    ModalField,
    modalInputClasses,
    ModalSection,
    modalTextareaClasses,
} from '@/components/modal';
import { FlagPhoneField } from '@/components/ui/flag-phone-field';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useFormChanges } from '@/hooks/use-form-changes';
import { offerUndo, pathwayLabel } from '@/data/system/helpers';
import { commitSystemChange, updateSystemState } from '@/data/system/store';
import {
    AVAILABILITY_LABELS,
    type ApplicantProfileRecord,
    type Availability,
} from '@/data/system/types';
import type { Pathway } from '@/types/agency';

const PATHWAY_OPTIONS: { value: Pathway | 'none'; label: string }[] = [
    { value: 'landbased', label: 'Land-based' },
    { value: 'seabased', label: 'Sea-based' },
    { value: 'none', label: 'No preference' },
];

const AVAILABILITY_OPTIONS: { value: Availability | 'none'; label: string }[] =
    [
        { value: 'immediately', label: AVAILABILITY_LABELS.immediately },
        { value: 'within_2_weeks', label: AVAILABILITY_LABELS.within_2_weeks },
        { value: 'within_1_month', label: AVAILABILITY_LABELS.within_1_month },
        {
            value: 'more_than_1_month',
            label: AVAILABILITY_LABELS.more_than_1_month,
        },
        { value: 'none', label: 'Not set' },
    ];

type ApplicantDraft = {
    headline: string;
    phoneNumber: string;
    currentLocation: string;
    professionalSummary: string;
    availability: Availability | 'none';
    preferredPathway: Pathway | 'none';
};

type ApplicantErrors = Partial<Record<keyof ApplicantDraft, string>>;

function toDraft(profile: ApplicantProfileRecord): ApplicantDraft {
    return {
        headline: profile.headline ?? '',
        phoneNumber: profile.phoneNumber ?? '',
        currentLocation: profile.currentLocation ?? '',
        professionalSummary: profile.professionalSummary ?? '',
        availability: profile.availability ?? 'none',
        preferredPathway: profile.preferredPathway ?? 'none',
    };
}

function validateDraft(draft: ApplicantDraft): ApplicantErrors {
    const errors: ApplicantErrors = {};

    if (draft.headline.trim() === '') {
        errors.headline = 'Enter a headline.';
    }

    if (draft.headline.trim().length > 160) {
        errors.headline = 'Keep the headline under 160 characters.';
    }

    if (
        draft.phoneNumber.trim() !== '' &&
        draft.phoneNumber.replace(/\D/g, '').length < 7
    ) {
        errors.phoneNumber =
            'Enter at least 7 digits, or leave the phone empty.';
    }

    if (draft.professionalSummary.length > 2_000) {
        errors.professionalSummary = 'Keep the summary under 2,000 characters.';
    }

    return errors;
}

/** Pairs the editable fields with their labels for the audit diff. */
const EDIT_FIELDS: { key: keyof ApplicantDraft; label: string }[] = [
    { key: 'headline', label: 'Headline' },
    { key: 'phoneNumber', label: 'Phone' },
    { key: 'currentLocation', label: 'Location' },
    { key: 'professionalSummary', label: 'Summary' },
    { key: 'availability', label: 'Availability' },
    { key: 'preferredPathway', label: 'Preferred pathway' },
];

/** Readable before/after values for the audit diff. */
function auditValue(
    key: keyof ApplicantDraft,
    value: ApplicantDraft[keyof ApplicantDraft],
): string | null {
    if (value === 'none') {
        return null;
    }

    if (key === 'availability' && value !== 'all') {
        return AVAILABILITY_LABELS[value as Availability];
    }

    if (key === 'preferredPathway' && value !== 'all') {
        return pathwayLabel(value as Pathway);
    }

    const text = String(value).trim();

    return text === '' ? null : text;
}

/** Side sheet that edits an applicant profile; `email` adds the locked sign-in email. */
export function ApplicantEditSheet({
    profile,
    email,
    subjectLabel,
    onClose,
}: {
    profile: ApplicantProfileRecord;
    email?: string;
    subjectLabel: string;
    onClose: () => void;
}) {
    const form = useFormChanges<ApplicantDraft>(toDraft(profile));
    const [errors, setErrors] = useState<ApplicantErrors>({});

    const clearError = (key: keyof ApplicantErrors) => {
        setErrors((current) =>
            current[key] === undefined
                ? current
                : { ...current, [key]: undefined },
        );
    };

    function save() {
        const found = validateDraft(form.values);

        setErrors(found);

        if (Object.keys(found).length > 0) {
            return;
        }

        const original = toDraft(profile);

        const changes = EDIT_FIELDS.filter(
            (field) => form.values[field.key] !== original[field.key],
        ).map((field) => ({
            field: field.label,
            from: auditValue(field.key, original[field.key]),
            to: auditValue(field.key, form.values[field.key]),
        }));

        if (changes.length === 0) {
            onClose();
            return;
        }

        const headline = form.values.headline.trim() || null;
        const phoneNumber = form.values.phoneNumber.trim() || null;
        const currentLocation = form.values.currentLocation.trim() || null;
        const professionalSummary =
            form.values.professionalSummary.trim() || null;
        const availability =
            form.values.availability === 'none'
                ? null
                : form.values.availability;
        const preferredPathway =
            form.values.preferredPathway === 'none'
                ? null
                : form.values.preferredPathway;

        commitSystemChange({
            action: 'update',
            subjectType: 'applicant',
            subjectId: profile.userId,
            subjectLabel,
            changes,
            apply: (current) => ({
                ...current,
                applicantProfiles: current.applicantProfiles.map((entry) =>
                    entry.userId === profile.userId
                        ? {
                              ...entry,
                              headline,
                              phoneNumber,
                              currentLocation,
                              professionalSummary,
                              availability,
                              preferredPathway,
                          }
                        : entry,
                ),
            }),
        });

        offerUndo(`Changes to “${subjectLabel}” saved.`, () => {
            updateSystemState((current) => ({
                ...current,
                applicantProfiles: current.applicantProfiles.map((entry) =>
                    entry.userId === profile.userId
                        ? {
                              ...entry,
                              headline: profile.headline,
                              phoneNumber: profile.phoneNumber,
                              currentLocation: profile.currentLocation,
                              professionalSummary: profile.professionalSummary,
                              availability: profile.availability,
                              preferredPathway: profile.preferredPathway,
                          }
                        : entry,
                ),
            }));
        });

        onClose();
    }

    return (
        <EntitySheet
            open
            onOpenChange={(open) => {
                if (!open) {
                    onClose();
                }
            }}
            title="Edit applicant"
            description="Contact details, profile text and preferences."
            data-testid="sheet-applicant-edit"
            footer={
                <SheetSaveActions
                    onCancel={onClose}
                    onSave={save}
                    saveLabel="Save changes"
                    saveDisabled={!form.isDirty}
                    data-testid="sheet-save-applicant"
                />
            }
        >
            <ModalSection title="Contact">
                <div className="grid gap-4 sm:grid-cols-2">
                    {email !== undefined && (
                        <ModalField
                            label="Email"
                            htmlFor="edit-applicant-email"
                        >
                            {/* The sign-in email is verified at signup; the applicant changes it from their own account. */}
                            <Input
                                id="edit-applicant-email"
                                type="email"
                                value={email}
                                readOnly
                                title="The applicant changes their email from their own account."
                                className={`${modalInputClasses} truncate bg-[#F9FBFB]`}
                                data-testid="locked-applicant-email"
                            />
                        </ModalField>
                    )}
                    <ModalField
                        label="Phone"
                        labelId="edit-applicant-phone-label"
                        error={errors.phoneNumber}
                    >
                        <FlagPhoneField
                            value={form.values.phoneNumber}
                            onChange={(value) => {
                                // A bare dial code ("+63") means no number.
                                form.setValue(
                                    'phoneNumber',
                                    value.includes(' ') ? value : '',
                                );
                                clearError('phoneNumber');
                            }}
                            labelledBy="edit-applicant-phone-label"
                            testIdPrefix="edit-applicant-phone"
                        />
                    </ModalField>
                </div>
                <ModalField
                    label="Current location"
                    htmlFor="edit-applicant-location"
                >
                    <Input
                        placeholder="e.g. Quezon City, Metro Manila"
                        id="edit-applicant-location"
                        value={form.values.currentLocation}
                        onChange={(event) => {
                            form.setValue(
                                'currentLocation',
                                event.target.value,
                            );
                            clearError('currentLocation');
                        }}
                        className={modalInputClasses}
                    />
                </ModalField>
            </ModalSection>

            <ModalSection title="Profile">
                <ModalField
                    label="Headline"
                    htmlFor="edit-applicant-headline"
                    error={errors.headline}
                >
                    <Input
                        placeholder="e.g. Registered nurse with 5 years of ICU experience"
                        id="edit-applicant-headline"
                        required
                        value={form.values.headline}
                        onChange={(event) => {
                            form.setValue('headline', event.target.value);
                            clearError('headline');
                        }}
                        aria-invalid={errors.headline ? true : undefined}
                        className={modalInputClasses}
                        data-testid="input-edit-applicant-headline"
                    />
                </ModalField>
                <ModalField
                    label="Professional summary"
                    htmlFor="edit-applicant-summary"
                    error={errors.professionalSummary}
                >
                    <Textarea
                        placeholder="A few sentences about their experience and strengths."
                        id="edit-applicant-summary"
                        value={form.values.professionalSummary}
                        maxLength={2_000}
                        onChange={(event) => {
                            form.setValue(
                                'professionalSummary',
                                event.target.value,
                            );
                            clearError('professionalSummary');
                        }}
                        aria-invalid={
                            errors.professionalSummary ? true : undefined
                        }
                        className={modalTextareaClasses}
                    />
                </ModalField>
            </ModalSection>

            <ModalSection title="Preferences">
                <ModalField
                    label="Availability"
                    labelId="edit-applicant-availability-label"
                >
                    <ModalChoice<ApplicantDraft['availability']>
                        options={AVAILABILITY_OPTIONS}
                        value={form.values.availability}
                        onChange={(next) => form.setValue('availability', next)}
                        labelledBy="edit-applicant-availability-label"
                        data-testid="choice-edit-applicant-availability"
                    />
                </ModalField>
                <ModalField
                    label="Preferred pathway"
                    labelId="edit-applicant-pathway-label"
                >
                    <ModalChoice<ApplicantDraft['preferredPathway']>
                        options={PATHWAY_OPTIONS}
                        value={form.values.preferredPathway}
                        onChange={(next) =>
                            form.setValue('preferredPathway', next)
                        }
                        labelledBy="edit-applicant-pathway-label"
                        data-testid="choice-edit-applicant-pathway"
                    />
                </ModalField>
            </ModalSection>
        </EntitySheet>
    );
}
