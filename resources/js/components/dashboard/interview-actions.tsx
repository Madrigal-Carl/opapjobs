import { router } from '@inertiajs/react';
import { useState } from 'react';
import { CalendarX, UserX } from 'lucide-react';
import { ModalField, modalTextareaClasses } from '@/components/modal';
import { ConfirmDialog } from '@/components/system/confirm-dialog';
import { Textarea } from '@/components/ui/textarea';
import { status as statusRoute } from '@/routes/dashboard/interviews';

export type InterviewOutcome = 'attended' | 'not_attended' | 'cancelled';

/** Records an interview outcome and reloads the given props. */
export function useInterviewStatusUpdate(only: string[], interviewId: number) {
    const [processing, setProcessing] = useState(false);
    const [reasonError, setReasonError] = useState<string | undefined>();

    return {
        processing,
        reasonError,
        mark: (
            status: InterviewOutcome,
            onSuccess?: () => void,
            reason?: string,
        ) =>
            router.patch(
                statusRoute.url(interviewId),
                reason === undefined ? { status } : { status, reason },
                {
                    preserveScroll: true,
                    only,
                    onStart: () => {
                        setProcessing(true);
                        setReasonError(undefined);
                    },
                    onFinish: () => setProcessing(false),
                    onError: (errors) => setReasonError(errors.reason),
                    onSuccess,
                },
            ),
    };
}

export const INTERVIEW_CANCEL_REASON_MAX = 500;

const CONFIRM_COPY: Record<
    Exclude<InterviewOutcome, 'attended'>,
    {
        title: string;
        description: (name: string) => string;
        label: string;
        cancelLabel: string;
    }
> = {
    cancelled: {
        title: 'Cancel this interview?',
        description: (name) =>
            `${name} is emailed that the interview is cancelled, with your reason. To set a new time, use Reschedule instead.`,
        label: 'Cancel interview',
        cancelLabel: 'Keep interview',
    },
    not_attended: {
        title: 'Mark as not attended?',
        description: (name) =>
            `${name} will be emailed that they missed the interview and asked to contact the agency.`,
        label: 'Mark not attended',
        cancelLabel: 'Cancel',
    },
};

/**
 * Both outcomes email the applicant, so they are confirmed first. Cancelling
 * also needs a reason, which goes into the applicant's email.
 */
export function InterviewOutcomeDialog({
    outcome,
    interviewId,
    applicantName,
    busy,
    reasonError,
    onOpenChange,
    onConfirm,
}: {
    outcome: Exclude<InterviewOutcome, 'attended'> | null;
    interviewId: number;
    applicantName: string;
    busy: boolean;
    /** Server-side error for the reason field. */
    reasonError?: string;
    onOpenChange: (open: boolean) => void;
    /** Receives the trimmed reason when cancelling, otherwise undefined. */
    onConfirm: (reason?: string) => void;
}) {
    const copy = CONFIRM_COPY[outcome ?? 'cancelled'];
    const [reason, setReason] = useState('');
    const [missingReason, setMissingReason] = useState(false);
    const cancelling = outcome === 'cancelled';
    const fieldId = `interview-cancel-reason-${interviewId}`;

    return (
        <ConfirmDialog
            open={outcome !== null}
            onOpenChange={(open) => {
                if (!open) {
                    setReason('');
                    setMissingReason(false);
                }
                onOpenChange(open);
            }}
            title={copy.title}
            description={copy.description(applicantName)}
            confirmLabel={copy.label}
            cancelLabel={copy.cancelLabel}
            destructive={cancelling}
            tone={cancelling ? 'red' : 'amber'}
            icon={cancelling ? CalendarX : UserX}
            width={cancelling ? 540 : 520}
            busy={busy}
            onConfirm={() => {
                if (!cancelling) {
                    onConfirm();

                    return;
                }
                if (reason.trim() === '') {
                    setMissingReason(true);

                    return;
                }
                onConfirm(reason.trim());
            }}
            data-testid={`dialog-interview-${outcome ?? 'closed'}-${interviewId}`}
        >
            {cancelling && (
                <ModalField
                    label="Reason"
                    htmlFor={fieldId}
                    error={
                        missingReason
                            ? `Enter a reason so ${applicantName.split(' ')[0]} knows why.`
                            : reasonError
                    }
                >
                    <Textarea
                        id={fieldId}
                        value={reason}
                        maxLength={INTERVIEW_CANCEL_REASON_MAX}
                        required
                        aria-invalid={missingReason || !!reasonError}
                        onChange={(event) => {
                            setReason(event.target.value);
                            setMissingReason(false);
                        }}
                        placeholder="The applicant will see this in the email."
                        className={modalTextareaClasses}
                        data-testid={`input-interview-cancel-reason-${interviewId}`}
                    />
                </ModalField>
            )}
        </ConfirmDialog>
    );
}
