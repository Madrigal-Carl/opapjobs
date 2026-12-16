import { Form, Head, Link } from '@inertiajs/react';
import { AuthPhotoPage } from '@/components/auth/auth-photo-page';
import { Button } from '@/components/ui/button';
import { PasswordField } from '@/components/ui/password-field';
import { logout } from '@/routes';
import { update } from '@/routes/default-password';

/** Staff on the default password choose their own here before anything else opens. */
export default function ChangePassword({
    passwordRules,
}: {
    passwordRules: string;
}) {
    return (
        <AuthPhotoPage
            title="Choose your password"
            description="Your email is verified. Replace the default password to continue."
        >
            <Head title="Choose your password" />

            <Form
                {...update.form()}
                resetOnError={['password', 'password_confirmation']}
            >
                {({ processing, errors }) => (
                    <div className="grid gap-6">
                        <PasswordField
                            id="password"
                            label="New password"
                            name="password"
                            autoComplete="new-password"
                            autoFocus
                            required
                            passwordrules={passwordRules}
                            error={errors.password}
                        />

                        <PasswordField
                            id="password_confirmation"
                            label="Type it again"
                            name="password_confirmation"
                            autoComplete="new-password"
                            required
                            passwordrules={passwordRules}
                            error={errors.password_confirmation}
                        />

                        <Button
                            type="submit"
                            className="w-full"
                            loading={processing}
                            data-testid="button-change-password"
                        >
                            Save and continue
                        </Button>

                        <Link
                            className="mx-auto text-sm font-semibold text-[var(--teal)] underline-offset-4 hover:underline"
                            href={logout()}
                            as="button"
                            data-testid="link-change-password-logout"
                        >
                            Log out
                        </Link>
                    </div>
                )}
            </Form>
        </AuthPhotoPage>
    );
}
