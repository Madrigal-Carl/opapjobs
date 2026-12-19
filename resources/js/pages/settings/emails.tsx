import { Head, router } from '@inertiajs/react';
import { Check } from 'lucide-react';
import { useState } from 'react';
import Heading from '@/components/heading';
import { Switch } from '@/components/ui/switch';
import { update } from '@/routes/settings/emails';

const ALWAYS_SENT = [
    {
        title: 'Application updates',
        text: 'When you apply, and when an agency moves or closes your application.',
    },
    {
        title: 'Interviews',
        text: 'New, changed or cancelled interviews, and a reminder the day before.',
    },
    {
        title: 'Account and security',
        text: 'Email checks, password resets and sign-in codes.',
    },
];

/** Settings › Emails, for applicants: the Jobs for you switch saves as soon as it flips. */
export default function EmailSettings({ jobsForYou }: { jobsForYou: boolean }) {
    const [enabled, setEnabled] = useState(jobsForYou);
    const [saving, setSaving] = useState(false);

    function toggle(next: boolean) {
        setEnabled(next);
        router.patch(
            update().url,
            { jobs_for_you: next },
            {
                preserveScroll: true,
                onStart: () => setSaving(true),
                onFinish: () => setSaving(false),
                onError: () => setEnabled(!next),
            },
        );
    }

    return (
        <>
            <Head title="Email settings" />

            <section className="rounded-lg border border-[var(--line)] bg-white p-6">
                <Heading
                    variant="small"
                    title="Emails you can turn off"
                    description="Changes save straight away."
                />

                <div className="mt-5 flex items-start justify-between gap-4 rounded-lg border border-[var(--line)] p-4">
                    <div className="min-w-0">
                        <p
                            id="jobs-for-you-label"
                            className="text-base font-semibold text-[var(--navy)]"
                        >
                            Jobs for you
                        </p>
                        <p
                            id="jobs-for-you-text"
                            className="mt-0.5 text-[15px] text-[var(--slate)]"
                        >
                            Every Monday, up to 6 new jobs picked from your work
                            history, skills and saved jobs.
                        </p>
                        <p
                            role="status"
                            className="mt-2 text-sm font-semibold text-[var(--teal)]"
                        >
                            {saving
                                ? 'Saving…'
                                : enabled
                                  ? 'On. Your next email comes Monday.'
                                  : 'Off. You won’t get this email.'}
                        </p>
                    </div>
                    <Switch
                        checked={enabled}
                        onCheckedChange={toggle}
                        disabled={saving}
                        aria-labelledby="jobs-for-you-label"
                        aria-describedby="jobs-for-you-text"
                        data-testid="switch-jobs-for-you"
                    />
                </div>
            </section>

            <section className="rounded-lg border border-[var(--line)] bg-white p-6">
                <Heading
                    variant="small"
                    title="Always sent"
                    description="You need these to follow your applications."
                />
                <ul className="mt-4 flex flex-col gap-3">
                    {ALWAYS_SENT.map((item) => (
                        <li key={item.title} className="flex gap-3">
                            <Check
                                size={20}
                                className="mt-0.5 flex-none text-[var(--teal)]"
                                aria-hidden="true"
                            />
                            <span>
                                <span className="block text-base font-semibold text-[var(--navy)]">
                                    {item.title}
                                </span>
                                <span className="text-[15px] text-[var(--slate)]">
                                    {item.text}
                                </span>
                            </span>
                        </li>
                    ))}
                </ul>
            </section>
        </>
    );
}
