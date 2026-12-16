import { Form, Head, Link, usePoll } from '@inertiajs/react';
import { AuthPhotoPage } from '@/components/auth/auth-photo-page';
import { Button } from '@/components/ui/button';
import { logout } from '@/routes';
import { send } from '@/routes/default-password';

/**
 * Staff on the default password wait here until the emailed link is opened, on this
 * device or another. The server redirects the poll once that happens.
 */
export default function VerifySignIn({
    email,
    status,
}: {
    email: string;
    status?: string | null;
}) {
    usePoll(3000, { only: ['email'] }, { keepAlive: true });

    return (
        <AuthPhotoPage
            title="Check your email"
            description={`We sent a link to ${email}. Open it here or on your phone. This page will move on by itself.`}
        >
            <Head title="Check your email" />

            {status === 'sent' && (
                <p
                    className="mb-5 rounded-md border border-[var(--teal)]/30 bg-[var(--teal-light)] px-4 py-3 text-sm font-medium text-[var(--navy)]"
                    role="status"
                    data-testid="status-sign-in-link-sent"
                >
                    We sent the link again.
                </p>
            )}

            <Form {...send.form()}>
                {({ processing }) => (
                    <Button
                        type="submit"
                        className="w-full"
                        loading={processing}
                        data-testid="button-resend-sign-in-link"
                    >
                        Send the link again
                    </Button>
                )}
            </Form>

            <div className="mt-8 border-t border-[var(--line)] pt-7 text-center">
                <Link
                    className="text-sm font-semibold text-[var(--teal)] underline-offset-4 transition hover:text-[var(--navy)] hover:underline"
                    href={logout()}
                    as="button"
                    data-testid="link-verify-sign-in-logout"
                >
                    Log out
                </Link>
            </div>
        </AuthPhotoPage>
    );
}
