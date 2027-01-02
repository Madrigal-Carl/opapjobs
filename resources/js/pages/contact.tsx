import { Head, useForm, usePage } from '@inertiajs/react';
import {
    Check,
    ChevronDown,
    ChevronRight,
    Clock3,
    Mail,
    Phone,
    Send,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { CONTACT_DESKS, CONTACT_DETAILS, CONTACT_FAQS } from '@/data/contact';
import { useIsStaff } from '@/hooks/use-is-staff';
import { store as contactStore } from '@/routes/contact';
import { index as jobsIndex } from '@/routes/jobs';

/**
 * Contact.
 *
 * The page exists to answer the questions that stop someone applying, so
 * the FAQ is the larger half and is readable without filling anything in.
 * The form is deliberately short and asks for a topic rather than a
 * free-text one, because almost every message lands on one of the desks
 * below and the reader should be able to self-route before sending.
 */
export default function Contact({ subjects }: { subjects: ContactSubject[] }) {
    const { props } = usePage();
    const user = props.auth.user;
    const isStaff = useIsStaff();

    return (
        <>
            <Head title="Contact us" />

            <section className="contact-body">
                <div className="shell">
                    <section
                        aria-label="Contact"
                        className="mb-6 flex flex-wrap items-center gap-x-12 gap-y-7 rounded-lg border border-[#DBE3E5] bg-white p-[clamp(24px,4vw,48px)]"
                    >
                        <div className="flex flex-[1_1_380px] flex-col gap-3.5">
                            <span className="text-[15px] font-bold text-[#1F6F66]">
                                Contact us
                            </span>
                            <h1 className="m-0 font-serif text-[clamp(34px,4.4vw,52px)] leading-[1.05] font-extrabold tracking-[-0.045em] text-[#102A43]">
                                Ask before you apply,
                                <br />
                                <span className="text-[#379F9A]">
                                    not after.
                                </span>
                            </h1>
                            <p className="m-0 max-w-[460px] text-[17px] leading-relaxed text-[#17334B]">
                                Check the answers below first. If yours isn't
                                there, write to the right desk — one reply, no
                                runaround.
                            </p>
                        </div>
                        <ul className="m-0 flex flex-[1_1_320px] list-none flex-col gap-3 p-0">
                            <li>
                                <a
                                    className="flex min-h-16 items-center gap-3.5 rounded-lg bg-[#F3F7F5] px-4 py-3 text-[#102A43] hover:bg-[#E8F3F1]"
                                    href={`tel:${CONTACT_DETAILS.phone.replaceAll(' ', '')}`}
                                >
                                    <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-white text-[#379F9A]">
                                        <Phone size={20} aria-hidden="true" />
                                    </span>
                                    <span className="flex-1">
                                        <span className="block text-[13px] text-[#5D7180]">
                                            Call
                                        </span>
                                        <b className="text-[17px]">
                                            {CONTACT_DETAILS.phone}
                                        </b>
                                    </span>
                                </a>
                            </li>
                            <li>
                                <a
                                    className="flex min-h-16 items-center gap-3.5 rounded-lg bg-[#F3F7F5] px-4 py-3 text-[#102A43] hover:bg-[#E8F3F1]"
                                    href={`mailto:${CONTACT_DETAILS.email}`}
                                >
                                    <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-white text-[#379F9A]">
                                        <Mail size={20} aria-hidden="true" />
                                    </span>
                                    <span className="flex-1">
                                        <span className="block text-[13px] text-[#5D7180]">
                                            Email
                                        </span>
                                        <b className="text-[17px]">
                                            {CONTACT_DETAILS.email}
                                        </b>
                                    </span>
                                </a>
                            </li>
                            <li className="flex min-h-16 items-center gap-3.5 rounded-lg bg-[#F3F7F5] px-4 py-3 text-[#102A43]">
                                <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-white text-[#379F9A]">
                                    <Clock3 size={20} aria-hidden="true" />
                                </span>
                                <span className="flex-1">
                                    <span className="block text-[13px] text-[#5D7180]">
                                        Open
                                    </span>
                                    <b className="text-[17px]">
                                        {CONTACT_DETAILS.hours}
                                    </b>
                                </span>
                            </li>
                        </ul>
                    </section>
                    <div className="contact-columns">
                        <div>
                            <div className="contact-card">
                                <h2>Send us a message</h2>
                                <p className="contact-lede">
                                    Tell us what it is about and we will route
                                    it. We reply within one working day.
                                </p>
                                <ContactForm
                                    defaultEmail={user?.email ?? ''}
                                    signedIn={Boolean(user)}
                                    subjects={subjects}
                                />
                            </div>
                        </div>

                        <aside className="contact-faq">
                            <h2>Answered before you ask</h2>
                            <ul>
                                {CONTACT_FAQS.map(
                                    ({ id, question, answer }) => (
                                        <li key={id}>
                                            <details
                                                data-testid={`faq-${id}`}
                                                name="contact-faq"
                                            >
                                                <summary>{question}</summary>
                                                <p>{answer}</p>
                                            </details>
                                        </li>
                                    ),
                                )}
                            </ul>

                            {!isStaff && (
                                <div className="contact-cta">
                                    <p className="contact-cta-title">
                                        Ready to look at real openings?
                                    </p>
                                    <p className="contact-cta-body">
                                        Every listing here names the agency
                                        handling it.
                                    </p>
                                    <Button asChild size="sm">
                                        <a href={jobsIndex.url()}>
                                            Browse jobs{' '}
                                            <ChevronRight
                                                size={14}
                                                aria-hidden="true"
                                            />
                                        </a>
                                    </Button>
                                </div>
                            )}
                        </aside>
                    </div>
                </div>
            </section>
        </>
    );
}

type ContactSubject = { value: string; label: string };

type ContactFormProps = {
    defaultEmail: string;
    signedIn: boolean;
    subjects: ContactSubject[];
};

/**
 * The message form. Messages land in the superadmin's inbox; replies go
 * out by email, so a guest must leave an address.
 */
function ContactForm({ defaultEmail, signedIn, subjects }: ContactFormProps) {
    const form = useForm({
        subject: subjects[0]?.value ?? '',
        name: '',
        email: defaultEmail,
        message: '',
    });
    const [sent, setSent] = useState(false);

    if (sent) {
        return (
            <div
                className="contact-sent"
                role="status"
                data-testid="contact-sent"
            >
                <Check
                    size={20}
                    className="text-[var(--teal)]"
                    aria-hidden="true"
                />
                <h3>Message sent</h3>
                <p className="contact-sent-note">
                    We reply by email to <b>{form.data.email}</b>.
                </p>

                <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                        form.reset('message');
                        setSent(false);
                    }}
                    data-testid="button-contact-another"
                >
                    Send another message
                </Button>
            </div>
        );
    }

    const submit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        form.post(contactStore.url(), {
            preserveScroll: true,
            onSuccess: () => setSent(true),
        });
    };

    return (
        <form className="contact-form" onSubmit={submit} noValidate>
            <div className="field">
                <label className="field-label" htmlFor="contact-subject">
                    What is this about?
                </label>
                <div className="relative">
                    <select
                        id="contact-subject"
                        className="field-control"
                        value={form.data.subject}
                        onChange={(event) =>
                            form.setData('subject', event.target.value)
                        }
                        data-testid="select-contact-subject"
                    >
                        {subjects.map(({ value, label }) => (
                            <option key={value} value={value}>
                                {label}
                            </option>
                        ))}
                    </select>
                    <ChevronDown
                        size={20}
                        strokeWidth={2.2}
                        aria-hidden="true"
                        className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-[var(--slate)]"
                    />
                </div>
                <p className="field-hint">
                    Goes to {deskFor(form.data.subject).label.toLowerCase()}.
                </p>
                <InputError message={form.errors.subject} />
            </div>

            {!signedIn && (
                <div className="field">
                    <label className="field-label" htmlFor="contact-name">
                        Your name
                    </label>
                    <input
                        id="contact-name"
                        type="text"
                        className="field-control"
                        value={form.data.name}
                        placeholder="Optional"
                        autoComplete="name"
                        onChange={(event) =>
                            form.setData('name', event.target.value)
                        }
                        data-testid="input-contact-name"
                    />
                    <InputError message={form.errors.name} />
                </div>
            )}

            <div className="field">
                <label className="field-label" htmlFor="contact-email">
                    {signedIn ? 'Sending as' : 'Your email'}
                </label>
                <input
                    id="contact-email"
                    type="email"
                    className="field-control"
                    value={form.data.email}
                    readOnly={signedIn}
                    required={!signedIn}
                    autoComplete="email"
                    placeholder="you@example.com"
                    onChange={(event) =>
                        form.setData('email', event.target.value)
                    }
                    aria-invalid={Boolean(form.errors.email)}
                    data-testid="input-contact-email"
                />
                {signedIn && (
                    <p className="field-hint">
                        Signed in as this account. Message us from another
                        address using{' '}
                        <a href={`mailto:${CONTACT_DETAILS.email}`}>
                            {CONTACT_DETAILS.email}
                        </a>
                        .
                    </p>
                )}
                <InputError message={form.errors.email} />
            </div>

            <div className="field">
                <label className="field-label" htmlFor="contact-message">
                    Your message
                </label>
                <Textarea
                    id="contact-message"
                    className="field-control"
                    rows={6}
                    required
                    maxLength={5000}
                    value={form.data.message}
                    placeholder="Include the job title or agency if it is about a listing."
                    onChange={(event) =>
                        form.setData('message', event.target.value)
                    }
                    aria-invalid={Boolean(form.errors.message)}
                    data-testid="input-contact-message"
                />
                <InputError message={form.errors.message} />
            </div>

            <Button
                type="submit"
                disabled={form.processing}
                data-testid="button-contact-send"
            >
                Send message <Send size={14} aria-hidden="true" />
            </Button>
        </form>
    );
}

/** The desk a subject belongs to, so the hint never lies. */
function deskFor(subject: string) {
    const deskId =
        subject === 'listing'
            ? 'verification'
            : subject === 'account' || subject === 'site_issue'
              ? 'support'
              : 'applications';

    return CONTACT_DESKS.find((desk) => desk.id === deskId) ?? CONTACT_DESKS[0];
}
