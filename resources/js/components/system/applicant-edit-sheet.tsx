import { useState } from 'react';
import {
    EntitySheet,
    SheetSaveActions,
} from '@/components/system/entity-sheet';
import { TextAreaField, TextField } from '@/components/system/form-text-field';
import { LockedField } from '@/components/system/locked-field';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { useFormChanges } from '@/hooks/use-form-changes';
import { offerUndo, pathwayLabel } from '@/data/system/helpers';
import { commitSystemChange, updateSystemState } from '@/data/system/store';
import {
    AVAILABILITY_LABELS,
    type ApplicantProfileRecord,
    type Availability,
} from '@/data/system/types';
import type { Pathway } from '@/types/agency';

const PATHWAY_OPTIONS = [
    { value: 'none', label: 'No preference' },
    { value: 'landbased', label: 'Land-based' },
    { value: 'seabased', label: 'Sea-based' },
];

const AVAILABILITY_OPTIONS = [
    { value: 'none', label: 'Any availability' },
    { value: 'immediately', label: AVAILABILITY_LABELS.immediately },
    { value: 'within_2_weeks', label: AVAILABILITY_LABELS.within_2_weeks },
    { value: 'within_1_month', label: AVAILABILITY_LABELS.within_1_month },
    {
        value: 'more_than_1_month',
        label: AVAILABILITY_LABELS.more_than_1_month,
    },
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
            description="What Agencies see on the applicant directory, and how to reach the applicant."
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
            {email !== undefined && (
                <LockedField
                    label="Email"
                    value={
                        <span className="font-mono text-xs break-all">
                            {email}
                        </span>
                    }
                    reason="The sign-in email is verified at signup, so it cannot be edited here — the applicant changes it from their own account, and Support can re-send the verification link from Accounts."
                    data-testid="locked-applicant-email"
                />
            )}
            <TextField
                id="edit-applicant-headline"
                label="Headline"
                required
                value={form.values.headline}
                onChange={(value) => {
                    form.setValue('headline', value);
                    clearError('headline');
                }}
                error={errors.headline}
                data-testid="input-edit-applicant-headline"
            />
            <div className="grid gap-5 sm:grid-cols-2">
                <TextField
                    id="edit-applicant-phone"
                    label="Phone"
                    type="tel"
                    value={form.values.phoneNumber}
                    onChange={(value) => {
                        form.setValue('phoneNumber', value);
                        clearError('phoneNumber');
                    }}
                    error={errors.phoneNumber}
                />
                <TextField
                    id="edit-applicant-location"
                    label="Current location"
                    value={form.values.currentLocation}
                    onChange={(value) => {
                        form.setValue('currentLocation', value);
                        clearError('currentLocation');
                    }}
                />
            </div>
            <TextAreaField
                id="edit-applicant-summary"
                label="Professional summary"
                value={form.values.professionalSummary}
                onChange={(value) => {
                    form.setValue('professionalSummary', value);
                    clearError('professionalSummary');
                }}
                error={errors.professionalSummary}
                maxLength={2_000}
                hint="Plain text."
            />
            <div className="flex flex-col gap-2">
                <Label htmlFor="edit-applicant-availability">
                    Availability
                </Label>
                <Select
                    value={form.values.availability}
                    onValueChange={(next) =>
                        form.setValue(
                            'availability',
                            next as ApplicantDraft['availability'],
                        )
                    }
                >
                    <SelectTrigger
                        id="edit-applicant-availability"
                        data-testid="select-edit-applicant-availability"
                    >
                        <SelectValue placeholder="Any availability" />
                    </SelectTrigger>
                    <SelectContent>
                        {AVAILABILITY_OPTIONS.map((option) => (
                            <SelectItem key={option.value} value={option.value}>
                                {option.label}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            </div>
            <div className="flex flex-col gap-2">
                <Label htmlFor="edit-applicant-pathway">
                    Preferred pathway
                </Label>
                <Select
                    value={form.values.preferredPathway}
                    onValueChange={(next) =>
                        form.setValue(
                            'preferredPathway',
                            next as ApplicantDraft['preferredPathway'],
                        )
                    }
                >
                    <SelectTrigger
                        id="edit-applicant-pathway"
                        data-testid="select-edit-applicant-pathway"
                    >
                        <SelectValue placeholder="No preference" />
                    </SelectTrigger>
                    <SelectContent>
                        {PATHWAY_OPTIONS.map((option) => (
                            <SelectItem key={option.value} value={option.value}>
                                {option.label}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
                <p className="text-xs text-[var(--slate)]">
                    Used to file the applicant under Land-based or Sea-based job
                    posts.
                </p>
            </div>
        </EntitySheet>
    );
}
