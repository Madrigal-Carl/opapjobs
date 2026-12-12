import { Head, usePage } from '@inertiajs/react';
import { Check, ChevronRight, Clock3, Mail, Phone, Send } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { toast } from '@/components/ui/sonner';
import { CONTACT_DESKS, CONTACT_DETAILS, CONTACT_FAQS } from '@/data/contact';
import { index as jobsIndex } from '@/routes/jobs';

/** The subjects the form offers, so a message arrives already routed. */
const SUBJECTS = [
    'An application I sent',
    'An agency or employer listing',
    'My account or my resume',
    'Something looks wrong on this site',
    'Something else',
] as const;

/**
 * Contact.
 *
 * The page exists to answer the questions that stop someone applying, so
 * the FAQ is the larger half and is readable without filling anything in.
 * The form is deliberately short and asks for a topic rather than a
 * free-text one, because almost every message lands on one of the desks
 * below and the reader should be able to self-route before sending.
 */
export default function Contact() {
    const { props } = usePage();
    const user = props.auth.user;

    return (
        <>
            <Head>
                <title>
                    Contact OPAP Jobs Abroad — applications, agencies and
                    support
                </title>
            </Head>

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

                            <div className="contact-cta">
                                <p className="contact-cta-title">
                                    Ready to look at real openings?
                                </p>
                                <p className="contact-cta-body">
                                    Every listing here names the accredited
                                    agency handling it.
                                </p>
                                <Button asChild size="sm">
                                    <a href={jobsIndex.url()}>
                                        Browse verified jobs{' '}
                                        <ChevronRight
                                            size={14}
                                            aria-hidden="true"
                                        />
                                    </a>
                                </Button>
                            </div>
                        </aside>
                    </div>
                </div>
            </section>
        </>
    );
}

type ContactFormProps = {
    defaultEmail: string;
    signedIn: boolean;
};

/**
 * The message form.
 *
 * There is no endpoint yet, so submitting shows what would have been sent
 * rather than pretending a message was delivered. That honesty matters more
 * than a fake success state: an applicant who believes they reported a
 * fraudulent listing will not report it anywhere else.
 */
function ContactForm({ defaultEmail, signedIn }: ContactFormProps) {
    const [subject, setSubject] = useState<string>(SUBJECTS[0]);
    const [name, setName] = useState(defaultEmail ? '' : '');
    const [email, setEmail] = useState(defaultEmail);
    const [message, setMessage] = useState('');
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
                <h3>Here is what would be sent</h3>
                <p className="contact-sent-note">
                    There is no inbox behind this form yet, so nothing was
                    actually delivered. Write to{' '}
                    <a href={`mailto:${CONTACT_DETAILS.email}`}>
                        {CONTACT_DETAILS.email}
                    </a>{' '}
                    with these details and it will reach the right desk.
                </p>

                <dl className="contact-sent-summary">
                    <div>
                        <dt>To</dt>
                        <dd>{deskFor(subject).label}</dd>
                    </div>
                    <div>
                        <dt>Subject</dt>
                        <dd>{subject}</dd>
                    </div>
                    {name && (
                        <div>
                            <dt>From</dt>
                            <dd>{name}</dd>
                        </div>
                    )}
                    <div>
                        <dt>Email</dt>
                        <dd>{email || 'Not given'}</dd>
                    </div>
                    <div>
                        <dt>Message</dt>
                        <dd>{message}</dd>
                    </div>
                </dl>

                <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => setSent(false)}
                    data-testid="button-contact-back"
                >
                    Edit the message
                </Button>
            </div>
        );
    }

    const submit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        // A guest who leaves the address blank has nothing to reply to, so
        // the form is never submitted in that state.
        if (!message.trim()) {
            toast('Add a message first', {
                description: 'Even one line helps us route it.',
            });

            return;
        }

        setSent(true);
    };

    return (
        <form className="contact-form" onSubmit={submit}>
            <div className="field">
                <label className="field-label" htmlFor="contact-subject">
                    What is this about?
                </label>
                <select
                    id="contact-subject"
                    className="field-control"
                    value={subject}
                    onChange={(event) => setSubject(event.target.value)}
                    data-testid="select-contact-subject"
                >
                    {SUBJECTS.map((option) => (
                        <option key={option} value={option}>
                            {option}
                        </option>
                    ))}
                </select>
                <p className="field-hint">
                    Goes to {deskFor(subject).label.toLowerCase()}.
                </p>
            </div>

            {!signedIn && (
                <div className="field-row">
                    <div className="field">
                        <label className="field-label" htmlFor="contact-name">
                            Your name
                        </label>
                        <input
                            id="contact-name"
                            type="text"
                            className="field-control"
                            value={name}
                            placeholder="Optional"
                            onChange={(event) => setName(event.target.value)}
                            data-testid="input-contact-name"
                        />
                    </div>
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
                    value={email}
                    readOnly={signedIn}
                    placeholder="you@example.com"
                    onChange={(event) => setEmail(event.target.value)}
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
            </div>

            <div className="field">
                <label className="field-label" htmlFor="contact-message">
                    Your message
                </label>
                <Textarea
                    id="contact-message"
                    className="field-control"
                    rows={6}
                    value={message}
                    placeholder="Include the job title or agency if it is about a listing."
                    onChange={(event) => setMessage(event.target.value)}
                    data-testid="input-contact-message"
                />
            </div>

            <Button type="submit" data-testid="button-contact-send">
                Review the message <Send size={14} aria-hidden="true" />
            </Button>
        </form>
    );
}

/** The desk a subject belongs to, so the hint never lies. */
function deskFor(subject: string) {
    if (subject.includes('agency') || subject.includes('listing')) {
        return (
            CONTACT_DESKS.find((desk) => desk.id === 'verification') ??
            CONTACT_DESKS[0]
        );
    }

    if (subject.includes('account') || subject.includes('resume')) {
        return (
            CONTACT_DESKS.find((desk) => desk.id === 'support') ??
            CONTACT_DESKS[0]
        );
    }

    return (
        CONTACT_DESKS.find((desk) => desk.id === 'applications') ??
        CONTACT_DESKS[0]
    );
}
