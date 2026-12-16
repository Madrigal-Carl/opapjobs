import { Form, Head, Link } from '@inertiajs/react';
import { ArrowLeft } from 'lucide-react';
import { AuthPhotoPage } from '@/components/auth/auth-photo-page';
import { Button } from '@/components/ui/button';
import { home, logout } from '@/routes';
import { send } from '@/routes/verification';

export default function VerifyEmail({ status }: { status?: string }) {
    return (
        <AuthPhotoPage
            title="Verify your email"
            description="Please verify your email address by clicking on the link we just emailed to you. If you didn’t receive it, we’ll gladly send another."
            above={
                <div className="mb-4 flex items-center gap-3 font-mono text-[10px] font-bold tracking-[0.16em] text-[var(--teal)] uppercase">
                    <Link
                        className="inline-flex items-center gap-1.5 transition hover:underline hover:underline-offset-4"
                        href={home()}
                        data-testid="link-verify-return"
                    >
                        <ArrowLeft
                            size={14}
                            strokeWidth={2.5}
                            aria-hidden="true"
                        />
                        RETURN
                    </Link>
                </div>
            }
        >
            <Head title="Email verification" />
            {status === 'verification-link-sent' && (
                <p
                    className="mb-5 rounded-md border border-[var(--teal)]/30 bg-[var(--teal-light)] px-4 py-3 text-sm font-medium text-[var(--navy)]"
                    role="status"
                    data-testid="status-verify-email"
                >
                    A new verification link has been sent to your email.
                </p>
            )}

            <Form {...send.form()} className="space-y-5">
                {({ processing }) => (
                    <Button
                        type="submit"
                        className="w-full"
                        loading={processing}
                        data-testid="button-verify-resend"
                    >
                        Resend verification email
                    </Button>
                )}
            </Form>

            <div className="mt-8 border-t border-[var(--line)] pt-7 text-center">
                <Link
                    className="text-sm font-semibold text-[var(--teal)] underline-offset-4 transition hover:text-[var(--navy)] hover:underline"
                    href={logout()}
                    as="button"
                    data-testid="link-verify-logout"
                >
                    Log out
                </Link>
            </div>
        </AuthPhotoPage>
    );
}
