import { Form, Head } from '@inertiajs/react';
import { AuthPhotoPage } from '@/components/auth/auth-photo-page';
import { Button } from '@/components/ui/button';

const timeFormat = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
});

/** The emailed link opened on another device: one tap lets the waiting device go on. */
export default function ConfirmSignIn({
    state,
    email,
    device,
    signedInAt,
    approveUrl,
}: {
    state: 'confirm' | 'approved' | 'expired';
    email: string | null;
    device: string;
    signedInAt: number;
    approveUrl: string;
}) {
    const copy = {
        confirm: {
            title: 'Is this you?',
            description: `${email} signed in on ${device} on ${timeFormat.format(new Date(signedInAt * 1000))}.`,
        },
        approved: {
            title: 'Email verified',
            description:
                'Go back to the device where you signed in. It will ask you to choose your password.',
        },
        expired: {
            title: 'This link no longer works',
            description:
                'Go back to the device where you signed in and send the link again.',
        },
    }[state];

    return (
        <AuthPhotoPage title={copy.title} description={copy.description}>
            <Head title={copy.title} />

            {state === 'confirm' && (
                <Form action={approveUrl} method="post">
                    {({ processing }) => (
                        <>
                            <Button
                                type="submit"
                                className="w-full"
                                loading={processing}
                                data-testid="button-approve-sign-in"
                            >
                                Yes, it’s me
                            </Button>
                            <p className="mt-5 text-sm leading-6 text-[var(--slate)]">
                                Not you? Close this page and tell your
                                administrator.
                            </p>
                        </>
                    )}
                </Form>
            )}
        </AuthPhotoPage>
    );
}
