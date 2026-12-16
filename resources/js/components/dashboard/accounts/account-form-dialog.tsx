import { router } from '@inertiajs/react';
import { zodResolver } from '@hookform/resolvers/zod';
import {
    Mail,
    Pencil,
    ShieldCheck,
    TriangleAlert,
    UserPlus,
    UserRound,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import {
    AccountSeatsCard,
    seatsAreFull,
} from '@/components/dashboard/accounts/account-seats-card';
import {
    Modal,
    ModalAction,
    ModalCancel,
    ModalField,
    modalInputClasses,
    ModalPerson,
    ModalSection,
    modalSelectClasses,
    modalTextareaClasses,
} from '@/components/modal';
import { FlagPhoneField } from '@/components/ui/flag-phone-field';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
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
import { cn } from '@/lib/utils';
import {
    store as storeAccount,
    update as updateAccount,
} from '@/routes/dashboard/accounts';
import {
    ACCOUNT_ROLE_LABELS,
    type AccountAgency,
    type AccountRow,
    type AccountSeats,
} from '@/types/account';

const ROLE_CHOICES = [
    {
        value: 'agency',
        icon: UserRound,
        hint: 'Posts jobs and handles applications.',
    },
    {
        value: 'admin',
        icon: ShieldCheck,
        hint: 'Runs the agency and its staff accounts.',
    },
] as const;

/**
 * Add or edit an account, shared by an agency's admin and the superadmin. The
 * superadmin first picks the role and agency; the admin also keeps notes.
 * Mount it only while open, so it always starts from the current values.
 */
export function AccountFormDialog({
    account,
    agencies,
    seats: ownSeats,
    defaultPassword,
    onClose,
}: {
    /** The account to edit, or null to add one. */
    account: AccountRow | null;
    /** The superadmin's agencies to pick from; null for an agency's admin. */
    agencies: AccountAgency[] | null;
    /** The admin's own agency's seats. */
    seats: AccountSeats | null;
    /** What new and reset accounts sign in with the first time. */
    defaultPassword: string | null;
    onClose: () => void;
}) {
    const picksAgency = agencies !== null && account === null;
    const [processing, setProcessing] = useState(false);
    const [resetPassword, setResetPassword] = useState(false);
    const {
        register,
        handleSubmit,
        setError,
        setValue,
        watch,
        formState: { errors, isSubmitted },
    } = useForm<StaffAccountForm>({
        defaultValues: account
            ? staffAccountFormFromAccount(account)
            : {
                  ...emptyStaffAccountForm,
                  ...(picksAgency && { role: 'agency', agency_id: '' }),
              },
        resolver: zodResolver(staffAccountFormSchema),
    });
    const values = watch();
    const agency = agencies?.find(({ id }) => String(id) === values.agency_id);
    const seats = picksAgency ? agency?.seats : ownSeats;
    const full = account === null && seatsAreFull(seats);

    const submit = handleSubmit((form) => {
        const options = {
            preserveScroll: true,
            onStart: () => setProcessing(true),
            onFinish: () => setProcessing(false),
            onSuccess: onClose,
            onError: (serverErrors: Record<string, string>) => {
                for (const field of STAFF_ACCOUNT_FIELDS) {
                    if (serverErrors[field]) {
                        setError(
                            field,
                            { type: 'server', message: serverErrors[field] },
                            { shouldFocus: true },
                        );
                    }
                }
            },
        };
        const payload = toStaffAccountPayload(form);

        if (account) {
            router.put(
                updateAccount(account.id).url,
                { ...payload, reset_password: resetPassword },
                options,
            );
            return;
        }

        router.post(
            storeAccount().url,
            {
                ...payload,
                ...(picksAgency && {
                    role: form.role,
                    agency_id: Number(form.agency_id),
                }),
            },
            options,
        );
    });

    return (
        <Modal
            open
            onOpenChange={(open) => {
                if (!open) {
                    onClose();
                }
            }}
            tone="teal"
            icon={account ? Pencil : UserPlus}
            title={account ? 'Edit account' : 'Add account'}
            description={
                account
                    ? 'Changes apply as soon as you save.'
                    : picksAgency
                      ? 'For an agency’s admin or staff.'
                      : 'For someone who works at your agency.'
            }
            width={640}
            locked={processing}
            data-testid="dialog-account-form"
            footer={
                <>
                    <ModalCancel onClick={onClose} disabled={processing} />
                    <ModalAction
                        type="submit"
                        form="form-account"
                        busy={processing}
                        disabled={full}
                        data-testid="button-save-account"
                    >
                        {account ? 'Save changes' : 'Add account'}
                    </ModalAction>
                </>
            }
        >
            <form id="form-account" onSubmit={submit} noValidate>
                <fieldset
                    disabled={processing}
                    className="m-0 flex min-w-0 flex-col gap-5 border-0 p-0"
                >
                    {account && (
                        <ModalPerson
                            large
                            name={account.name}
                            subtitle={
                                account.role
                                    ? `${ACCOUNT_ROLE_LABELS[account.role]} · ${account.agency?.name}`
                                    : ACCOUNT_ROLE_LABELS.agency
                            }
                        />
                    )}

                    {picksAgency && (
                        <ModalSection title="Role and agency">
                            <div
                                role="radiogroup"
                                aria-label="Role"
                                className="grid gap-3 sm:grid-cols-2"
                            >
                                {ROLE_CHOICES.map(
                                    ({ value, icon: Icon, hint }) => (
                                        <label
                                            key={value}
                                            className="relative flex cursor-pointer items-start gap-3 rounded-xl border-2 border-[#DBE3E5] bg-white p-4 transition-colors hover:border-[#379F9A] has-[:checked]:border-[#379F9A] has-[:checked]:bg-[#EEF8F7] has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[var(--teal)]/40"
                                            data-testid={`choice-role-${value}`}
                                        >
                                            <input
                                                type="radio"
                                                value={value}
                                                {...register('role')}
                                                className="sr-only"
                                            />
                                            <span
                                                className={cn(
                                                    'flex size-10 shrink-0 items-center justify-center rounded-[10px]',
                                                    values.role === value
                                                        ? 'bg-[#1F6F66] text-white'
                                                        : 'bg-[#EEF2F4] text-[#3E5466]',
                                                )}
                                            >
                                                <Icon
                                                    className="size-5"
                                                    aria-hidden="true"
                                                />
                                            </span>
                                            <span className="min-w-0">
                                                <b className="block text-base text-[#102A43]">
                                                    {ACCOUNT_ROLE_LABELS[value]}
                                                </b>
                                                <span className="text-sm leading-snug text-[#5D7180]">
                                                    {hint}
                                                </span>
                                            </span>
                                        </label>
                                    ),
                                )}
                            </div>
                            <ModalField
                                label="Agency"
                                htmlFor="account-agency"
                                error={errors.agency_id?.message}
                            >
                                <Select
                                    value={values.agency_id ?? ''}
                                    onValueChange={(value) =>
                                        setValue('agency_id', value, {
                                            shouldValidate: true,
                                        })
                                    }
                                >
                                    <SelectTrigger
                                        id="account-agency"
                                        aria-invalid={Boolean(errors.agency_id)}
                                        className={modalSelectClasses}
                                        data-testid="select-account-agency"
                                    >
                                        <SelectValue placeholder="Choose an agency" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {agencies.map(({ id, name }) => (
                                            <SelectItem
                                                key={id}
                                                value={String(id)}
                                            >
                                                {name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </ModalField>
                        </ModalSection>
                    )}

                    {!account && <AccountSeatsCard seats={seats} />}

                    {full && (
                        <FormNote icon={TriangleAlert} warning>
                            All staff seats are taken. Archive an account or
                            raise the seat limit first.
                        </FormNote>
                    )}

                    {!full && values.role === 'admin' && agency?.admin && (
                        <FormNote icon={TriangleAlert} warning>
                            <b>{agency.admin}</b> is the admin now. They will
                            become agency staff and this person takes over.
                        </FormNote>
                    )}

                    <ModalSection title="Person">
                        <ModalField
                            label="Full name"
                            htmlFor="account-name"
                            error={errors.name?.message}
                        >
                            <Input
                                id="account-name"
                                autoComplete="off"
                                placeholder="e.g. Maria Santos"
                                {...register('name')}
                                aria-invalid={Boolean(errors.name)}
                                className={modalInputClasses}
                                data-testid="input-account-name"
                            />
                        </ModalField>
                        <div className="grid gap-4 sm:grid-cols-2">
                            <ModalField
                                label="Work email"
                                htmlFor="account-email"
                                hint="They sign in with this email."
                                error={errors.email?.message}
                            >
                                <Input
                                    id="account-email"
                                    type="email"
                                    autoComplete="off"
                                    placeholder="name@agency.com"
                                    {...register('email')}
                                    aria-invalid={Boolean(errors.email)}
                                    className={modalInputClasses}
                                    data-testid="input-account-email"
                                />
                            </ModalField>
                            <ModalField
                                label="Mobile number"
                                labelId="account-phone-label"
                                optional
                                error={errors.phone?.message}
                            >
                                <FlagPhoneField
                                    value={values.phone}
                                    onChange={(value) =>
                                        setValue('phone', value, {
                                            shouldDirty: true,
                                            shouldValidate: isSubmitted,
                                        })
                                    }
                                    labelledBy="account-phone-label"
                                    testIdPrefix="account-phone"
                                />
                            </ModalField>
                        </div>
                    </ModalSection>

                    <ModalSection title="Sign-in">
                        <ModalField
                            label={account ? 'Password' : 'Default password'}
                            htmlFor="account-password"
                            hint={
                                account && !resetPassword
                                    ? 'Hidden for safety. Reset it if they can’t sign in.'
                                    : 'They sign in with this, verify their email, then choose their own.'
                            }
                        >
                            <div className="flex flex-wrap gap-3 sm:flex-nowrap">
                                <Input
                                    id="account-password"
                                    readOnly
                                    value={
                                        account && !resetPassword
                                            ? '********'
                                            : (defaultPassword ?? '')
                                    }
                                    className={cn(
                                        modalInputClasses,
                                        'bg-white! text-[#102A43]!',
                                    )}
                                    data-testid="input-account-password"
                                />
                                {account && (
                                    <ModalCancel
                                        onClick={() =>
                                            setResetPassword(!resetPassword)
                                        }
                                        className="h-12 shrink-0"
                                        data-testid="button-reset-password"
                                    >
                                        {resetPassword
                                            ? 'Keep old password'
                                            : 'Reset password'}
                                    </ModalCancel>
                                )}
                            </div>
                        </ModalField>
                    </ModalSection>

                    {resetPassword && (
                        <FormNote icon={TriangleAlert} warning>
                            When you save, they’ll be signed out and their old
                            password stops working.
                        </FormNote>
                    )}

                    {agencies === null && (
                        <ModalSection title="Notes">
                            <ModalField
                                label="Internal notes"
                                htmlFor="account-notes"
                                optional
                                error={errors.notes?.message}
                                hint={`Only admins see this. ${values.notes.length.toLocaleString('en-US')} / ${STAFF_NOTES_MAX.toLocaleString('en-US')}`}
                            >
                                <Textarea
                                    id="account-notes"
                                    placeholder="Role, branch, or anything your team should know."
                                    {...register('notes')}
                                    aria-invalid={Boolean(errors.notes)}
                                    className={modalTextareaClasses}
                                    data-testid="input-account-notes"
                                />
                            </ModalField>
                        </ModalSection>
                    )}

                    {!account && !full && (
                        <FormNote icon={Mail}>
                            They’ll get an email to verify the first time they
                            sign in.
                        </FormNote>
                    )}
                </fieldset>
            </form>
        </Modal>
    );
}

function FormNote({
    icon: Icon,
    warning = false,
    children,
}: {
    icon: typeof Mail;
    warning?: boolean;
    children: ReactNode;
}) {
    return (
        <p
            role={warning ? 'status' : undefined}
            className={cn(
                'm-0 flex items-start gap-3 rounded-xl px-4 py-3 text-[15px] leading-normal',
                warning
                    ? 'bg-[#FDF3DC] text-[#5C3A06]'
                    : 'bg-[#E6F4F2] text-[#17514B]',
            )}
        >
            <Icon className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
            <span>{children}</span>
        </p>
    );
}
