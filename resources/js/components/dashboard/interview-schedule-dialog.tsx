import { router } from '@inertiajs/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { CalendarClock, MapPin, Phone, Video } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import {
    Modal,
    ModalAction,
    ModalCancel,
    ModalChoice,
    ModalField,
    modalInputClasses,
    ModalPerson,
    ModalSection,
    modalTextareaClasses,
} from '@/components/modal';
import { FlagPhoneField } from '@/components/ui/flag-phone-field';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
    INTERVIEW_FORM_FIELDS,
    INTERVIEW_NOTES_MAX,
    INTERVIEW_SERVER_FIELD_ALIASES,
    interviewFormFrom,
    interviewFormSchema,
    todayInputValue,
    toInterviewPayload,
    type InterviewForm,
} from '@/data/interview-form';
import { store as storeInterview } from '@/routes/dashboard/applications/interviews';
import {
    INTERVIEW_MODE_LABELS,
    type DashboardInterview,
    type InterviewModeValue,
} from '@/types/dashboard-interview';

const MODE_ICONS = { in_person: MapPin, online: Video, phone: Phone };

const MODE_OPTIONS = (
    Object.keys(INTERVIEW_MODE_LABELS) as InterviewModeValue[]
).map((value) => ({
    value,
    label: INTERVIEW_MODE_LABELS[value],
    icon: MODE_ICONS[value],
}));

/**
 * Books an interview: for a shortlisted application this also moves it to
 * For Interview; for one already there it reschedules (the previous slot is
 * kept as Rescheduled). `only` lists the props to reload after saving.
 */
export function InterviewScheduleDialog({
    open,
    onOpenChange,
    applicationId,
    applicantName,
    previous = null,
    subtitle,
    only,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    applicationId: number;
    applicantName: string;
    /** The latest slot, whose details pre-fill the form; a scheduled one is being rescheduled. */
    previous?: DashboardInterview | null;
    /** Under the applicant's name, e.g. the job title and place. */
    subtitle?: string;
    only: string[];
}) {
    // A cancelled or past slot only pre-fills the form; only a live one is being rescheduled.
    const rescheduling = previous?.status === 'scheduled';
    const [processing, setProcessing] = useState(false);
    const {
        register,
        handleSubmit,
        reset,
        setError,
        setValue,
        watch,
        formState: { errors, isSubmitted },
    } = useForm<InterviewForm>({
        defaultValues: interviewFormFrom(previous),
        resolver: zodResolver(interviewFormSchema),
    });

    useEffect(() => {
        if (open) {
            reset(interviewFormFrom(previous));
        }
    }, [open, previous, reset]);

    const mode = watch('mode');
    const phone = watch('contact_phone');
    const notesLength = watch('notes').length;
    const idPrefix = `interview-${applicationId}`;

    const invalid = (field: keyof InterviewForm) => ({
        'aria-invalid': Boolean(errors[field]),
    });
    const firstName = applicantName.trim().split(/\s+/)[0] || applicantName;
    const formId = `form-schedule-interview-${applicationId}`;

    const submit = handleSubmit((values) => {
        router.post(
            storeInterview(applicationId).url,
            toInterviewPayload(values),
            {
                preserveScroll: true,
                only,
                onStart: () => setProcessing(true),
                onFinish: () => setProcessing(false),
                onSuccess: () => onOpenChange(false),
                onError: (serverErrors: Record<string, string>) => {
                    for (const [key, message] of Object.entries(serverErrors)) {
                        const field =
                            INTERVIEW_SERVER_FIELD_ALIASES[key] ??
                            (key as keyof InterviewForm);
                        if (INTERVIEW_FORM_FIELDS.includes(field)) {
                            setError(
                                field,
                                { type: 'server', message },
                                { shouldFocus: true },
                            );
                        }
                    }
                },
            },
        );
    });

    return (
        <Modal
            open={open}
            onOpenChange={(next) => {
                if (!processing) {
                    onOpenChange(next);
                }
            }}
            tone="teal"
            icon={CalendarClock}
            title={rescheduling ? 'Reschedule interview' : 'Schedule interview'}
            description={
                rescheduling
                    ? `The current slot is kept as Rescheduled and ${firstName} is emailed the new details.`
                    : `${firstName} is emailed the details as soon as you save.`
            }
            width={640}
            locked={processing}
            data-testid={`dialog-schedule-interview-${applicationId}`}
            footer={
                <>
                    <ModalCancel
                        onClick={() => onOpenChange(false)}
                        disabled={processing}
                    >
                        Cancel
                    </ModalCancel>
                    <ModalAction
                        type="submit"
                        form={formId}
                        busy={processing}
                        data-testid="button-save-interview"
                    >
                        {rescheduling
                            ? 'Reschedule interview'
                            : 'Schedule interview'}
                    </ModalAction>
                </>
            }
        >
            <ModalPerson name={applicantName} subtitle={subtitle} />

            <form id={formId} onSubmit={submit} noValidate data-testid={formId}>
                <fieldset
                    disabled={processing}
                    className="m-0 flex min-w-0 flex-col gap-5 border-0 border-t border-[#E6ECEE] p-0 pt-5"
                >
                    <ModalSection title="When">
                        <div className="grid gap-4 sm:grid-cols-3">
                            <ModalField
                                label="Date"
                                htmlFor={`${idPrefix}-date`}
                                error={errors.scheduled_date?.message}
                            >
                                <Input
                                    id={`${idPrefix}-date`}
                                    type="date"
                                    min={todayInputValue()}
                                    {...register('scheduled_date')}
                                    {...invalid('scheduled_date')}
                                    className={modalInputClasses}
                                    data-testid="input-interview-date"
                                />
                            </ModalField>
                            <ModalField
                                label="Time"
                                htmlFor={`${idPrefix}-time`}
                                error={errors.scheduled_time?.message}
                            >
                                <Input
                                    id={`${idPrefix}-time`}
                                    type="time"
                                    {...register('scheduled_time')}
                                    {...invalid('scheduled_time')}
                                    className={modalInputClasses}
                                    data-testid="input-interview-time"
                                />
                            </ModalField>
                            <ModalField
                                label="Duration (min)"
                                htmlFor={`${idPrefix}-duration`}
                                error={errors.duration_minutes?.message}
                            >
                                <Input
                                    id={`${idPrefix}-duration`}
                                    type="number"
                                    inputMode="numeric"
                                    min={15}
                                    max={480}
                                    step={15}
                                    {...register('duration_minutes')}
                                    {...invalid('duration_minutes')}
                                    className={modalInputClasses}
                                    data-testid="input-interview-duration"
                                />
                            </ModalField>
                        </div>
                        <p className="-mt-1 mb-0 text-sm text-[#5D7180]">
                            Times use your timezone (
                            {Intl.DateTimeFormat().resolvedOptions().timeZone}).
                        </p>
                    </ModalSection>

                    <ModalSection title="Where">
                        <ModalField
                            label="Interview type"
                            labelId={`${idPrefix}-mode-label`}
                        >
                            <ModalChoice<InterviewModeValue>
                                options={MODE_OPTIONS}
                                value={mode}
                                onChange={(value) =>
                                    setValue('mode', value, {
                                        shouldDirty: true,
                                        shouldValidate: isSubmitted,
                                    })
                                }
                                labelledBy={`${idPrefix}-mode-label`}
                                data-testid="segmented-interview-mode"
                            />
                        </ModalField>
                        {mode === 'in_person' && (
                            <ModalField
                                label="Location"
                                htmlFor={`${idPrefix}-location`}
                                error={errors.location?.message}
                            >
                                <Input
                                    id={`${idPrefix}-location`}
                                    placeholder="e.g. 5F Agency Office, Ayala Ave, Makati"
                                    {...register('location')}
                                    {...invalid('location')}
                                    className={modalInputClasses}
                                    data-testid="input-interview-location"
                                />
                            </ModalField>
                        )}
                        {mode === 'online' && (
                            <ModalField
                                label="Meeting link"
                                htmlFor={`${idPrefix}-link`}
                                error={errors.meeting_link?.message}
                            >
                                <Input
                                    id={`${idPrefix}-link`}
                                    type="url"
                                    placeholder="https://meet.google.com/…"
                                    {...register('meeting_link')}
                                    {...invalid('meeting_link')}
                                    className={modalInputClasses}
                                    data-testid="input-interview-link"
                                />
                            </ModalField>
                        )}
                    </ModalSection>

                    <ModalSection title="People">
                        <div className="grid gap-4 sm:grid-cols-2">
                            <ModalField
                                label="Interviewer"
                                htmlFor={`${idPrefix}-interviewer`}
                                error={errors.interviewer_name?.message}
                            >
                                <Input
                                    id={`${idPrefix}-interviewer`}
                                    placeholder="Who will run the interview"
                                    {...register('interviewer_name')}
                                    {...invalid('interviewer_name')}
                                    className={modalInputClasses}
                                    data-testid="input-interview-interviewer"
                                />
                            </ModalField>
                            <ModalField
                                label="Contact person"
                                htmlFor={`${idPrefix}-contact`}
                                error={errors.contact_person_name?.message}
                            >
                                <Input
                                    id={`${idPrefix}-contact`}
                                    placeholder="Who the applicant can reach"
                                    {...register('contact_person_name')}
                                    {...invalid('contact_person_name')}
                                    className={modalInputClasses}
                                    data-testid="input-interview-contact"
                                />
                            </ModalField>
                        </div>
                        <ModalField
                            label="Contact phone"
                            labelId={`${idPrefix}-phone-label`}
                            error={errors.contact_phone?.message}
                        >
                            <FlagPhoneField
                                value={phone}
                                onChange={(value) =>
                                    setValue('contact_phone', value, {
                                        shouldDirty: true,
                                        shouldValidate: isSubmitted,
                                    })
                                }
                                labelledBy={`${idPrefix}-phone-label`}
                                testIdPrefix="interview-phone"
                            />
                        </ModalField>
                    </ModalSection>

                    <ModalSection title="Notes">
                        <ModalField
                            label="Notes to the applicant"
                            htmlFor={`${idPrefix}-notes`}
                            optional
                            hint={`Shown in the email. ${notesLength.toLocaleString('en-US')} / ${INTERVIEW_NOTES_MAX.toLocaleString('en-US')}`}
                            error={errors.notes?.message}
                        >
                            <Textarea
                                id={`${idPrefix}-notes`}
                                placeholder="What to bring, dress code, who to ask for at reception."
                                {...register('notes')}
                                {...invalid('notes')}
                                className={modalTextareaClasses}
                                data-testid="input-interview-notes"
                            />
                        </ModalField>
                    </ModalSection>
                </fieldset>
            </form>
        </Modal>
    );
}
