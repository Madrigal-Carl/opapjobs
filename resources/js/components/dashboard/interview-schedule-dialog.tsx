import { router } from '@inertiajs/react';
import { zodResolver } from '@hookform/resolvers/zod';
import {
    CalendarClock,
    MapPin,
    StickyNote,
    UserRound,
    type LucideIcon,
} from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PhoneField } from '@/components/ui/phone-field';
import { SegmentedControl } from '@/components/ui/segmented-control';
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
import { cn } from '@/lib/utils';
import { store as storeInterview } from '@/routes/dashboard/applications/interviews';
import {
    INTERVIEW_MODE_LABELS,
    type DashboardInterview,
    type InterviewModeValue,
} from '@/types/dashboard-interview';

const inputClass =
    'h-10 min-w-0 px-3 py-0 text-sm text-[var(--navy)] focus-visible:ring-2 focus-visible:ring-[var(--teal)]/40 aria-invalid:border-destructive aria-invalid:focus:border-destructive aria-invalid:focus-visible:ring-destructive/20';
const labelClass = 'text-xs font-semibold text-[var(--navy)]';
const hintClass = 'text-[11px] leading-relaxed text-[var(--slate)]';

const MODE_OPTIONS = (
    Object.keys(INTERVIEW_MODE_LABELS) as InterviewModeValue[]
).map((value) => ({ value, label: INTERVIEW_MODE_LABELS[value] }));

function InterviewField({
    id,
    label,
    required,
    optional,
    hint,
    error,
    className,
    children,
}: {
    id: string;
    label: string;
    required?: boolean;
    optional?: boolean;
    hint?: string;
    error?: string;
    className?: string;
    children: ReactNode;
}) {
    return (
        <div className={cn('flex min-w-0 flex-col gap-1.5', className)}>
            <Label htmlFor={id} className={labelClass}>
                {label}
                {required && <span className="text-destructive"> *</span>}
                {optional && (
                    <span className="font-normal text-[var(--slate)]">
                        {' '}
                        (optional)
                    </span>
                )}
            </Label>
            {children}
            {hint && !error && (
                <p id={`${id}-hint`} className={hintClass}>
                    {hint}
                </p>
            )}
            <InputError
                id={`${id}-error`}
                message={error}
                role="alert"
                className="mt-0"
            />
        </div>
    );
}

function FormGroup({
    icon: Icon,
    title,
    children,
}: {
    icon: LucideIcon;
    title: string;
    children: ReactNode;
}) {
    const headingId = `interview-group-${title.toLowerCase().replaceAll(' ', '-')}`;

    return (
        <section
            aria-labelledby={headingId}
            className="flex min-w-0 flex-col gap-3 border-t border-[var(--line)] pt-4 first:border-t-0 first:pt-0"
        >
            <h3
                id={headingId}
                className="flex items-center gap-2 text-[11px] font-bold tracking-[0.08em] text-[var(--slate)] uppercase"
            >
                <Icon className="size-3.5" aria-hidden="true" />
                {title}
            </h3>
            {children}
        </section>
    );
}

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
    only,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    applicationId: number;
    applicantName: string;
    /** The latest slot, whose details pre-fill the form; a scheduled one is being rescheduled. */
    previous?: DashboardInterview | null;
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

    const invalid = (field: keyof InterviewForm, id: string) => ({
        'aria-invalid': Boolean(errors[field]),
        'aria-describedby': errors[field] ? `${id}-error` : undefined,
    });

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
        <Dialog
            open={open}
            onOpenChange={(next) => {
                if (!processing) {
                    onOpenChange(next);
                }
            }}
        >
            <DialogContent
                className="flex max-h-[calc(100dvh-2rem)] flex-col gap-0 overflow-hidden border-[var(--line)] p-0 sm:max-w-3xl"
                data-testid={`dialog-schedule-interview-${applicationId}`}
            >
                <DialogHeader className="shrink-0 flex-row items-start gap-4 border-b border-[var(--line)] px-6 py-4 pr-12 text-left">
                    <span
                        className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[var(--teal-light)] text-[var(--teal-ink)]"
                        aria-hidden="true"
                    >
                        <CalendarClock className="size-5" />
                    </span>
                    <div className="flex min-w-0 flex-col gap-1">
                        <DialogTitle className="font-serif text-lg leading-tight font-bold text-[var(--navy-deep)]">
                            {rescheduling
                                ? 'Reschedule interview'
                                : 'Schedule an interview'}
                        </DialogTitle>
                        <DialogDescription className="text-xs leading-relaxed text-[var(--slate)]">
                            {rescheduling ? (
                                <>
                                    Pick a new slot for{' '}
                                    <span className="font-medium wrap-anywhere text-[var(--navy)]">
                                        {applicantName}
                                    </span>
                                    . The current slot is kept as Rescheduled
                                    and they are emailed the new details.
                                </>
                            ) : (
                                <>
                                    <span className="font-medium wrap-anywhere text-[var(--navy)]">
                                        {applicantName}
                                    </span>{' '}
                                    moves to For Interview and is emailed these
                                    details.
                                </>
                            )}
                        </DialogDescription>
                    </div>
                </DialogHeader>

                <form
                    onSubmit={submit}
                    noValidate
                    className="flex min-h-0 flex-1 flex-col"
                    data-testid={`form-schedule-interview-${applicationId}`}
                >
                    {/* Scroll on a div: overflow on a <fieldset> is unreliable across browsers. */}
                    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
                        <fieldset
                            disabled={processing}
                            className="flex min-w-0 flex-col gap-4 px-6 py-4"
                        >
                            <FormGroup icon={CalendarClock} title="When">
                                <div className="grid gap-4 sm:grid-cols-3">
                                    <InterviewField
                                        id={`${idPrefix}-date`}
                                        label="Date"
                                        required
                                        error={errors.scheduled_date?.message}
                                    >
                                        <Input
                                            id={`${idPrefix}-date`}
                                            type="date"
                                            min={todayInputValue()}
                                            {...register('scheduled_date')}
                                            {...invalid(
                                                'scheduled_date',
                                                `${idPrefix}-date`,
                                            )}
                                            className={inputClass}
                                            data-testid="input-interview-date"
                                        />
                                    </InterviewField>
                                    <InterviewField
                                        id={`${idPrefix}-time`}
                                        label="Time"
                                        required
                                        error={errors.scheduled_time?.message}
                                    >
                                        <Input
                                            id={`${idPrefix}-time`}
                                            type="time"
                                            {...register('scheduled_time')}
                                            {...invalid(
                                                'scheduled_time',
                                                `${idPrefix}-time`,
                                            )}
                                            className={inputClass}
                                            data-testid="input-interview-time"
                                        />
                                    </InterviewField>
                                    <InterviewField
                                        id={`${idPrefix}-duration`}
                                        label="Duration (min)"
                                        optional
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
                                            {...invalid(
                                                'duration_minutes',
                                                `${idPrefix}-duration`,
                                            )}
                                            className={inputClass}
                                            data-testid="input-interview-duration"
                                        />
                                    </InterviewField>
                                </div>
                                <p className={hintClass}>
                                    Times use your timezone (
                                    {
                                        Intl.DateTimeFormat().resolvedOptions()
                                            .timeZone
                                    }
                                    ). The applicant’s email shows the same
                                    zone.
                                </p>
                            </FormGroup>

                            <FormGroup icon={MapPin} title="Where">
                                <div className="grid gap-4 sm:grid-cols-[auto_1fr]">
                                    <div className="flex flex-col gap-1.5">
                                        <span
                                            id={`${idPrefix}-mode-label`}
                                            className={labelClass}
                                        >
                                            Interview type
                                            <span className="text-destructive">
                                                {' '}
                                                *
                                            </span>
                                        </span>
                                        <SegmentedControl<InterviewModeValue>
                                            value={mode}
                                            onValueChange={(value) =>
                                                setValue('mode', value, {
                                                    shouldDirty: true,
                                                    shouldValidate: isSubmitted,
                                                })
                                            }
                                            options={MODE_OPTIONS}
                                            aria-labelledby={`${idPrefix}-mode-label`}
                                            data-testid="segmented-interview-mode"
                                        />
                                    </div>
                                    {mode === 'in_person' && (
                                        <InterviewField
                                            id={`${idPrefix}-location`}
                                            label="Location"
                                            required
                                            error={errors.location?.message}
                                        >
                                            <Input
                                                id={`${idPrefix}-location`}
                                                placeholder="e.g. 5F Agency Office, Ayala Ave, Makati"
                                                {...register('location')}
                                                {...invalid(
                                                    'location',
                                                    `${idPrefix}-location`,
                                                )}
                                                className={inputClass}
                                                data-testid="input-interview-location"
                                            />
                                        </InterviewField>
                                    )}
                                    {mode === 'online' && (
                                        <InterviewField
                                            id={`${idPrefix}-link`}
                                            label="Meeting link"
                                            required
                                            error={errors.meeting_link?.message}
                                        >
                                            <Input
                                                id={`${idPrefix}-link`}
                                                type="url"
                                                placeholder="https://meet.google.com/…"
                                                {...register('meeting_link')}
                                                {...invalid(
                                                    'meeting_link',
                                                    `${idPrefix}-link`,
                                                )}
                                                className={inputClass}
                                                data-testid="input-interview-link"
                                            />
                                        </InterviewField>
                                    )}
                                </div>
                            </FormGroup>

                            <FormGroup icon={UserRound} title="People">
                                <div className="grid gap-4 sm:grid-cols-[1fr_1fr_1.4fr]">
                                    <InterviewField
                                        id={`${idPrefix}-interviewer`}
                                        label="Interviewer"
                                        optional
                                        error={errors.interviewer_name?.message}
                                    >
                                        <Input
                                            id={`${idPrefix}-interviewer`}
                                            placeholder="Who will run the interview"
                                            {...register('interviewer_name')}
                                            {...invalid(
                                                'interviewer_name',
                                                `${idPrefix}-interviewer`,
                                            )}
                                            className={inputClass}
                                            data-testid="input-interview-interviewer"
                                        />
                                    </InterviewField>
                                    <InterviewField
                                        id={`${idPrefix}-contact`}
                                        label="Contact person"
                                        optional
                                        error={
                                            errors.contact_person_name?.message
                                        }
                                    >
                                        <Input
                                            id={`${idPrefix}-contact`}
                                            placeholder="Who the applicant can reach"
                                            {...register('contact_person_name')}
                                            {...invalid(
                                                'contact_person_name',
                                                `${idPrefix}-contact`,
                                            )}
                                            className={inputClass}
                                            data-testid="input-interview-contact"
                                        />
                                    </InterviewField>
                                    <InterviewField
                                        id={`${idPrefix}-phone`}
                                        label="Contact phone"
                                        optional
                                        error={errors.contact_phone?.message}
                                    >
                                        <PhoneField
                                            id={`${idPrefix}-phone`}
                                            value={phone}
                                            onChange={(value) =>
                                                setValue(
                                                    'contact_phone',
                                                    value,
                                                    {
                                                        shouldDirty: true,
                                                        shouldValidate:
                                                            isSubmitted,
                                                    },
                                                )
                                            }
                                            {...invalid(
                                                'contact_phone',
                                                `${idPrefix}-phone`,
                                            )}
                                        />
                                    </InterviewField>
                                </div>
                            </FormGroup>

                            <FormGroup icon={StickyNote} title="Notes">
                                <InterviewField
                                    id={`${idPrefix}-notes`}
                                    label="Notes to the applicant"
                                    optional
                                    hint="Included in the applicant’s email, e.g. what to bring or the dress code."
                                    error={errors.notes?.message}
                                >
                                    <Textarea
                                        id={`${idPrefix}-notes`}
                                        rows={2}
                                        {...register('notes')}
                                        {...invalid(
                                            'notes',
                                            `${idPrefix}-notes`,
                                        )}
                                        className="min-h-16 resize-y text-sm text-[var(--navy)] aria-invalid:border-destructive"
                                        data-testid="input-interview-notes"
                                    />
                                    <p
                                        className={cn(
                                            'self-end text-[11px] tabular-nums',
                                            notesLength > INTERVIEW_NOTES_MAX
                                                ? 'font-medium text-destructive'
                                                : 'text-[var(--slate)]',
                                        )}
                                        aria-live="polite"
                                    >
                                        {notesLength.toLocaleString('en-US')} /{' '}
                                        {INTERVIEW_NOTES_MAX.toLocaleString(
                                            'en-US',
                                        )}
                                    </p>
                                </InterviewField>
                            </FormGroup>
                        </fieldset>
                    </div>

                    <DialogFooter className="shrink-0 flex-col-reverse items-stretch gap-3 border-t border-[var(--line)] bg-[var(--surface-soft)]/50 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
                        <p className="text-[11px] text-[var(--slate)]">
                            Fields marked{' '}
                            <span className="text-destructive">*</span> are
                            required.
                        </p>
                        <div className="flex flex-col-reverse gap-2 sm:flex-row">
                            <Button
                                variant="secondary"
                                type="button"
                                onClick={() => onOpenChange(false)}
                                disabled={processing}
                            >
                                Cancel
                            </Button>
                            <Button
                                type="submit"
                                loading={processing}
                                data-testid="button-save-interview"
                            >
                                {rescheduling
                                    ? 'Reschedule interview'
                                    : 'Schedule interview'}
                            </Button>
                        </div>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
