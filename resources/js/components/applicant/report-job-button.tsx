import { useForm, usePage } from '@inertiajs/react';
import { Check, Flag } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import {
    Modal,
    ModalAction,
    ModalCancel,
    ModalField,
    modalInputClasses,
    modalTextareaClasses,
} from '@/components/modal';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { store as sendMessage } from '@/routes/contact';

/** Sends a report about one job post to OPAP's Contact Us inbox. Guests can report too. */
export function ReportJobButton({
    jobId,
    jobTitle,
}: {
    jobId: string;
    jobTitle: string;
}) {
    const { user } = usePage().props.auth;
    const [open, setOpen] = useState(false);
    const [sent, setSent] = useState(false);
    const form = useForm({
        subject: 'listing',
        job_post_id: Number(jobId),
        name: '',
        email: user?.email ?? '',
        message: '',
    });

    const submit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        form.post(sendMessage.url(), {
            preserveScroll: true,
            onSuccess: () => {
                setSent(true);
                form.reset('message');
            },
        });
    };

    return (
        <>
            <button
                type="button"
                className="inline-flex min-h-12 items-center gap-2 self-center px-3 text-base! font-bold! text-[#B42318] underline-offset-4 hover:underline"
                onClick={() => {
                    setSent(false);
                    setOpen(true);
                }}
                data-testid="button-report-job"
            >
                <Flag size={18} aria-hidden="true" /> Report this job
            </button>
            <Modal
                open={open}
                onOpenChange={setOpen}
                tone={sent ? 'teal' : 'red'}
                icon={sent ? Check : Flag}
                title={sent ? 'Report sent' : 'Report this job'}
                description={
                    sent
                        ? `OPAP will check it and reply to ${form.data.email}.`
                        : jobTitle
                }
                centered={sent}
                locked={form.processing}
                data-testid="dialog-report-job"
                footer={
                    sent ? (
                        <ModalAction onClick={() => setOpen(false)}>
                            Done
                        </ModalAction>
                    ) : (
                        <>
                            <ModalCancel
                                onClick={() => setOpen(false)}
                                disabled={form.processing}
                            />
                            <ModalAction
                                type="submit"
                                form="form-report-job"
                                busy={form.processing}
                                data-testid="button-report-job-send"
                            >
                                Send report
                            </ModalAction>
                        </>
                    )
                }
            >
                {!sent && (
                    <form
                        id="form-report-job"
                        className="flex flex-col gap-5"
                        onSubmit={submit}
                        noValidate
                    >
                        <ModalField
                            label="What is wrong?"
                            htmlFor="report-message"
                            hint="For example: it asks for money, or the agency isn’t real."
                            error={
                                form.errors.message ?? form.errors.job_post_id
                            }
                        >
                            <Textarea
                                id="report-message"
                                className={modalTextareaClasses}
                                value={form.data.message}
                                maxLength={5000}
                                aria-invalid={Boolean(form.errors.message)}
                                onChange={(event) =>
                                    form.setData('message', event.target.value)
                                }
                                data-testid="input-report-message"
                            />
                        </ModalField>
                        {!user && (
                            <ModalField
                                label="Your email"
                                htmlFor="report-email"
                                hint="So OPAP can reply. The agency doesn’t see it."
                                error={form.errors.email}
                            >
                                <Input
                                    id="report-email"
                                    type="email"
                                    autoComplete="email"
                                    className={modalInputClasses}
                                    value={form.data.email}
                                    placeholder="you@example.com"
                                    aria-invalid={Boolean(form.errors.email)}
                                    onChange={(event) =>
                                        form.setData(
                                            'email',
                                            event.target.value,
                                        )
                                    }
                                    data-testid="input-report-email"
                                />
                            </ModalField>
                        )}
                    </form>
                )}
            </Modal>
        </>
    );
}
