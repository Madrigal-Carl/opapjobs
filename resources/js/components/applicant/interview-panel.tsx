import { router } from '@inertiajs/react';
import { CalendarClock, CalendarX2, Check, CircleCheck } from 'lucide-react';
import { useState } from 'react';
import { ModalField, modalTextareaClasses } from '@/components/modal';
import { ConfirmDialog } from '@/components/system/confirm-dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { reply as replyRoute } from '@/routes/interviews';
import {
    formatInterviewTime,
    INTERVIEW_MODE_LABELS,
    type InterviewReplyValue,
} from '@/types/dashboard-interview';
import type { ApplicantInterview } from '@/types/public-catalog';

const REPLY_TEXT: Record<InterviewReplyValue, string> = {
    confirmed: 'You confirmed this interview.',
    declined: 'You said you can’t attend.',
    move_requested: 'You asked to move this interview.',
};

/** The booked interview on a My Jobs card: when, where, and the applicant's answer. */
export function InterviewPanel({
    interview,
    jobTitle,
}: {
    interview: ApplicantInterview;
    jobTitle: string;
}) {
    const [asking, setAsking] = useState<'declined' | 'move_requested' | null>(
        null,
    );
    const [note, setNote] = useState('');
    const [error, setError] = useState<string>();
    const [busy, setBusy] = useState(false);
    const isMove = asking === 'move_requested';

    const send = (reply: InterviewReplyValue) =>
        router.patch(
            replyRoute(interview.id).url,
            {
                reply,
                note: reply === 'confirmed' ? null : note.trim() || null,
            },
            {
                preserveScroll: true,
                onStart: () => setBusy(true),
                onSuccess: () => {
                    setAsking(null);
                    setNote('');
                },
                onError: (errors) => setError(Object.values(errors)[0]),
                onFinish: () => setBusy(false),
            },
        );

    const ask = (reply: 'declined' | 'move_requested') => {
        setError(undefined);
        setAsking(reply);
    };

    const facts = [
        ['Type', INTERVIEW_MODE_LABELS[interview.mode]],
        ['Place', interview.location],
        ['Interviewer', interview.interviewerName],
        ['Contact', interview.contact],
        ['Notes', interview.notes],
    ].filter((fact): fact is [string, string] => Boolean(fact[1]));

    return (
        <section
            className="mt-5 flex flex-col gap-4 rounded-lg border border-[#BFDFDB] bg-[#F1F9F8] p-5"
            aria-label={`Interview for ${jobTitle}`}
            data-testid={`interview-panel-${interview.id}`}
        >
            <div className="flex items-start gap-3">
                <CalendarClock
                    size={24}
                    className="mt-0.5 shrink-0 text-[#1F6F66]"
                    aria-hidden="true"
                />
                <div>
                    <p className="m-0 text-sm font-bold text-[#1F6F66]">
                        Your interview
                    </p>
                    <p className="m-0 text-lg font-bold text-[#102A43]">
                        {formatInterviewTime({
                            scheduled_at: interview.scheduledAt,
                            timezone: interview.timezone,
                        })}
                        {interview.durationMinutes
                            ? ` · ${interview.durationMinutes} min`
                            : ''}
                    </p>
                </div>
            </div>

            <dl className="m-0 grid gap-x-6 gap-y-3 text-base sm:grid-cols-2">
                {facts.map(([label, value]) => (
                    <div key={label} className="min-w-0">
                        <dt className="text-sm text-[#5D7180]">{label}</dt>
                        <dd className="m-0 [overflow-wrap:anywhere] whitespace-pre-line text-[#17334B]">
                            {value}
                        </dd>
                    </div>
                ))}
                {interview.meetingLink && (
                    <div className="min-w-0">
                        <dt className="text-sm text-[#5D7180]">Meeting link</dt>
                        <dd className="m-0">
                            <a
                                href={interview.meetingLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="font-bold [overflow-wrap:anywhere] text-[#1F6F66] underline"
                            >
                                {interview.meetingLink}
                            </a>
                        </dd>
                    </div>
                )}
            </dl>

            {interview.reply && (
                <p
                    className="m-0 flex items-start gap-2 text-base text-[#17334B]"
                    role="status"
                    data-testid={`interview-reply-${interview.id}`}
                >
                    <CircleCheck
                        size={20}
                        className="mt-0.5 shrink-0 text-[#1F6F66]"
                        aria-hidden="true"
                    />
                    <span>
                        <b>{REPLY_TEXT[interview.reply]}</b>
                        {interview.replyNote && ` “${interview.replyNote}”`}
                    </span>
                </p>
            )}

            {interview.canReply && (
                <div className="flex flex-wrap gap-2.5">
                    {interview.reply !== 'confirmed' && (
                        <Button
                            type="button"
                            size="lg"
                            disabled={busy}
                            onClick={() => send('confirmed')}
                            data-testid={`button-interview-confirm-${interview.id}`}
                        >
                            <Check size={18} aria-hidden="true" /> I’ll be there
                        </Button>
                    )}
                    <Button
                        type="button"
                        variant="secondary"
                        size="lg"
                        disabled={busy}
                        onClick={() => ask('move_requested')}
                        data-testid={`button-interview-move-${interview.id}`}
                    >
                        Ask to move it
                    </Button>
                    {interview.reply !== 'declined' && (
                        <Button
                            type="button"
                            variant="secondary"
                            size="lg"
                            disabled={busy}
                            onClick={() => ask('declined')}
                            data-testid={`button-interview-decline-${interview.id}`}
                        >
                            I can’t attend
                        </Button>
                    )}
                </div>
            )}

            <ConfirmDialog
                open={asking !== null}
                onOpenChange={(open) => !open && setAsking(null)}
                title={isMove ? 'Ask to move the interview?' : 'Can’t attend?'}
                description={
                    isMove
                        ? 'The agency decides on the new time. This one stays booked until then.'
                        : 'The agency is told. Your application stays open.'
                }
                icon={isMove ? CalendarClock : CalendarX2}
                tone="amber"
                confirmLabel={isMove ? 'Send request' : 'Tell the agency'}
                confirmDisabled={isMove && note.trim() === ''}
                busy={busy}
                onConfirm={() => asking && send(asking)}
                data-testid={`dialog-interview-reply-${interview.id}`}
            >
                <ModalField
                    label={
                        isMove ? 'Which days and times work for you?' : 'Reason'
                    }
                    optional={!isMove}
                    htmlFor={`interview-note-${interview.id}`}
                    error={error}
                >
                    <Textarea
                        id={`interview-note-${interview.id}`}
                        className={modalTextareaClasses}
                        maxLength={500}
                        value={note}
                        onChange={(event) => setNote(event.target.value)}
                        data-testid={`input-interview-note-${interview.id}`}
                    />
                </ModalField>
            </ConfirmDialog>
        </section>
    );
}
