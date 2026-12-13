import { router } from '@inertiajs/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Pencil, UserPlus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import {
    Modal,
    ModalAction,
    ModalCancel,
    ModalField,
    modalInputClasses,
    ModalSection,
    modalTextareaClasses,
} from '@/components/modal';
import { FlagPhoneField } from '@/components/ui/flag-phone-field';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
    STAFF_ACCOUNT_FIELDS,
    STAFF_NOTES_MAX,
    emptyStaffAccountForm,
    staffAccountFormFromAccount,
    staffAccountFormSchema,
    toStaffAccountPayload,
    type StaffAccountForm,
} from '@/data/staff-account-form';
import {
    store as storeAccount,
    update as updateAccount,
} from '@/routes/dashboard/accounts';
import type { Account } from '@/types/account';

type StaffFormDialogProps = {
    open: boolean;
    mode: 'add' | 'edit';
    account?: Account | null;
    /** Seat use, shown when adding: "2 of 3 seats used." */
    seats?: { used: number; limit: number | null };
    onOpenChange: (open: boolean) => void;
};

export function StaffFormDialog({
    open,
    mode,
    account,
    seats,
    onOpenChange,
}: StaffFormDialogProps) {
    const editing = mode === 'edit' && Boolean(account);
    const [processing, setProcessing] = useState(false);
    const {
        register,
        handleSubmit,
        reset,
        setError,
        setValue,
        watch,
        formState: { errors, isSubmitted },
    } = useForm<StaffAccountForm>({
        defaultValues: emptyStaffAccountForm,
        resolver: zodResolver(staffAccountFormSchema),
    });

    useEffect(() => {
        if (open) {
            reset(
                editing && account
                    ? staffAccountFormFromAccount(account)
                    : emptyStaffAccountForm,
            );
        }
    }, [account, editing, open, reset]);

    const phone = watch('phone');
    const notesLength = watch('notes').length;

    const invalid = (field: keyof StaffAccountForm) => ({
        'aria-invalid': Boolean(errors[field]),
    });

    const submit = handleSubmit((values) => {
        const options = {
            preserveScroll: true,
            onStart: () => setProcessing(true),
            onFinish: () => setProcessing(false),
            onSuccess: () => onOpenChange(false),
            onError: (serverErrors: Record<string, string>) => {
                for (const [field, message] of Object.entries(serverErrors)) {
                    if (
                        STAFF_ACCOUNT_FIELDS.includes(
                            field as keyof StaffAccountForm,
                        )
                    ) {
                        setError(
                            field as keyof StaffAccountForm,
                            { type: 'server', message },
                            { shouldFocus: true },
                        );
                    }
                }
            },
        };
        const payload = toStaffAccountPayload(values);

        if (editing && account) {
            router.put(updateAccount(account.id).url, payload, options);
            return;
        }

        router.post(storeAccount().url, payload, options);
    });

    const seatLine =
        seats && seats.limit
            ? ` ${seats.used} of ${seats.limit} seats used.`
            : '';

    return (
        <Modal
            open={open}
            onOpenChange={(next) => {
                if (!processing) {
                    onOpenChange(next);
                }
            }}
            tone="teal"
            icon={editing ? Pencil : UserPlus}
            title={editing ? 'Edit staff member' : 'Add staff member'}
            description={
                editing
                    ? 'Changes apply as soon as you save.'
                    : `They get an email to set their password.${seatLine}`
            }
            width={600}
            locked={processing}
            data-testid="dialog-staff-form"
            footer={
                <>
                    <ModalCancel
                        onClick={() => onOpenChange(false)}
                        disabled={processing}
                    >
                        Cancel
                    </ModalCancel>
                    <ModalAction
                        type="submit"
                        form="form-staff-account"
                        busy={processing}
                        data-testid="button-save-staff"
                    >
                        {editing ? 'Save changes' : 'Add staff member'}
                    </ModalAction>
                </>
            }
        >
            <form
                id="form-staff-account"
                onSubmit={submit}
                noValidate
                data-testid="form-staff-account"
            >
                <fieldset
                    disabled={processing}
                    className="m-0 flex min-w-0 flex-col gap-5 border-0 p-0"
                >
                    <ModalSection title="Identity">
                        <ModalField
                            label="Full name"
                            htmlFor="staff-full-name"
                            error={errors.name?.message}
                        >
                            <Input
                                id="staff-full-name"
                                autoComplete="name"
                                placeholder="e.g. Maria Santos"
                                {...register('name')}
                                {...invalid('name')}
                                className={modalInputClasses}
                                data-testid="input-staff-name"
                            />
                        </ModalField>
                    </ModalSection>

                    <ModalSection title="Contact">
                        <div className="grid gap-4 sm:grid-cols-2">
                            <ModalField
                                label="Work email"
                                htmlFor="staff-email"
                                hint={
                                    editing
                                        ? 'Changing it sends a new sign-in link.'
                                        : 'Their sign-in link is sent here.'
                                }
                                error={errors.email?.message}
                            >
                                <Input
                                    id="staff-email"
                                    type="email"
                                    autoComplete="email"
                                    placeholder="name@agency.com"
                                    {...register('email')}
                                    {...invalid('email')}
                                    className={modalInputClasses}
                                    data-testid="input-staff-email"
                                />
                            </ModalField>
                            <ModalField
                                label="Mobile number"
                                labelId="staff-mobile-number-label"
                                optional
                                error={errors.phone?.message}
                            >
                                <FlagPhoneField
                                    value={phone}
                                    onChange={(value) =>
                                        setValue('phone', value, {
                                            shouldDirty: true,
                                            shouldValidate: isSubmitted,
                                        })
                                    }
                                    labelledBy="staff-mobile-number-label"
                                    testIdPrefix="staff-mobile-number"
                                />
                            </ModalField>
                        </div>
                    </ModalSection>

                    <ModalSection title="Notes">
                        <ModalField
                            label="Internal notes"
                            htmlFor="staff-notes"
                            optional
                            error={errors.notes?.message}
                            hint={`Only admins see this. ${notesLength.toLocaleString('en-US')} / ${STAFF_NOTES_MAX.toLocaleString('en-US')}`}
                        >
                            <Textarea
                                id="staff-notes"
                                placeholder="Role, branch, or anything your team should know."
                                {...register('notes')}
                                {...invalid('notes')}
                                className={modalTextareaClasses}
                                data-testid="input-staff-notes"
                            />
                        </ModalField>
                    </ModalSection>
                </fieldset>
            </form>
        </Modal>
    );
}
