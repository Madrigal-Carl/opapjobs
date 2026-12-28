import { Form } from '@inertiajs/react';
import { UserX } from 'lucide-react';
import { useRef, useState } from 'react';
import ProfileController from '@/actions/App/Http/Controllers/Settings/ProfileController';
import Heading from '@/components/heading';
import { Button } from '@/components/ui/button';
import {
    Modal,
    ModalAction,
    ModalCancel,
    modalInputClasses,
} from '@/components/modal';
import { PasswordField } from '@/components/ui/password-field';

export default function DeleteUser({
    blockedReason,
}: {
    /** Shown in place of the button when this account can't be deleted. */
    blockedReason: string | null;
}) {
    const passwordInput = useRef<HTMLInputElement>(null);
    const [open, setOpen] = useState(false);
    const [processing, setProcessing] = useState(false);

    if (blockedReason) {
        return (
            <section className="rounded-lg border border-[var(--line)] bg-white p-6">
                <Heading
                    variant="small"
                    title="Delete account"
                    description={blockedReason}
                />
            </section>
        );
    }

    return (
        <section className="rounded-lg border border-red-200 bg-red-50/60 p-6">
            <Heading
                variant="small"
                title="Delete account"
                description="Erase your profile, files and answers"
            />
            <div className="mt-4 space-y-4">
                <div className="space-y-0.5 text-red-700">
                    <p className="font-semibold">Warning</p>
                    <p className="text-sm">
                        You can’t undo this. Download your data first if you
                        want a copy.
                    </p>
                </div>

                <Button
                    variant="destructive"
                    onClick={() => setOpen(true)}
                    data-test="delete-user-button"
                >
                    Delete account
                </Button>
                <Modal
                    open={open}
                    onOpenChange={(next) => {
                        if (!processing) {
                            setOpen(next);
                        }
                    }}
                    tone="red"
                    icon={UserX}
                    title="Delete your account for good?"
                    description="Your open applications are withdrawn, and your profile, files and answers are erased. Agencies keep only a record that someone applied. Reviews you wrote stay without your name."
                    width={560}
                    locked={processing}
                    footer={
                        <>
                            <ModalCancel
                                onClick={() => setOpen(false)}
                                disabled={processing}
                            >
                                Cancel
                            </ModalCancel>
                            <ModalAction
                                danger
                                type="submit"
                                form="form-delete-user"
                                busy={processing}
                                data-test="confirm-delete-user-button"
                            >
                                Delete account
                            </ModalAction>
                        </>
                    }
                >
                    <Form
                        id="form-delete-user"
                        {...ProfileController.destroy.form()}
                        options={{
                            preserveScroll: true,
                        }}
                        onStart={() => setProcessing(true)}
                        onFinish={() => setProcessing(false)}
                        onError={() => passwordInput.current?.focus()}
                        resetOnSuccess
                    >
                        {({ errors }) => (
                            <PasswordField
                                id="password"
                                label="Password"
                                name="password"
                                ref={passwordInput}
                                placeholder="Enter your password"
                                autoComplete="current-password"
                                hint="Needed to confirm it’s really you."
                                error={errors.password}
                                icon={null}
                                labelClassName="mb-2 block text-[15px] font-semibold tracking-normal text-[#102A43] normal-case"
                                inputClassName={`${modalInputClasses} pr-12`}
                            />
                        )}
                    </Form>
                </Modal>
            </div>
        </section>
    );
}
