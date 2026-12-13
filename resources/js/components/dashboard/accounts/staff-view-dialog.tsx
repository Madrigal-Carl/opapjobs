import { Pencil, UserRound } from 'lucide-react';
import {
    Modal,
    ModalAction,
    ModalCancel,
    ModalCaption,
    ModalDetails,
    ModalPerson,
    ModalPill,
} from '@/components/modal';
import type { Account } from '@/types/account';

type StaffViewDialogProps = {
    open: boolean;
    account: Account | null;
    onOpenChange: (open: boolean) => void;
    /** Shown as an "Edit details" action when the viewer may manage staff. */
    onEdit?: (account: Account) => void;
};

const dateFormat = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
});

function formatDate(value?: string | null): string | null {
    if (!value) {
        return null;
    }

    const date = new Date(value);

    return Number.isNaN(date.getTime()) ? value : dateFormat.format(date);
}

export function StaffViewDialog({
    open,
    account,
    onOpenChange,
    onEdit,
}: StaffViewDialogProps) {
    if (!account) {
        return null;
    }

    const active = account.status === 'Active';

    return (
        <Modal
            open={open}
            onOpenChange={onOpenChange}
            tone="navy"
            icon={UserRound}
            title="Staff account"
            width={560}
            data-testid="dialog-view-staff"
            footer={
                <>
                    <ModalCancel onClick={() => onOpenChange(false)}>
                        Close
                    </ModalCancel>
                    {onEdit && (
                        <ModalAction
                            onClick={() => onEdit(account)}
                            data-testid="button-view-edit-staff"
                        >
                            <Pencil aria-hidden="true" /> Edit details
                        </ModalAction>
                    )}
                </>
            }
        >
            <ModalPerson
                large
                name={account.fullName}
                subtitle="Staff account"
                aside={
                    <ModalPill tone={active ? 'teal' : 'amber'}>
                        <span
                            aria-hidden="true"
                            className="size-2 rounded-full bg-current"
                        />
                        {account.status}
                    </ModalPill>
                }
            />

            <ModalDetails
                rows={[
                    {
                        label: 'Work email',
                        value: (
                            <a
                                href={`mailto:${account.email}`}
                                className="[overflow-wrap:anywhere] text-inherit underline-offset-4 hover:underline"
                            >
                                {account.email}
                            </a>
                        ),
                    },
                    {
                        label: 'Mobile number',
                        value: account.phone ? (
                            <a
                                href={`tel:${account.phone.replaceAll(' ', '')}`}
                                className="text-inherit underline-offset-4 hover:underline"
                            >
                                {account.phone}
                            </a>
                        ) : (
                            'Not provided'
                        ),
                    },
                    {
                        label: 'Jobs created',
                        value: account.jobsCreated.toLocaleString('en-US'),
                    },
                    {
                        label: 'Last sign-in',
                        value:
                            formatDate(account.lastActive) ?? 'Never signed in',
                    },
                    {
                        label: 'Date added',
                        value: formatDate(account.dateAdded) ?? 'Unknown',
                    },
                ]}
            />

            <div>
                <ModalCaption>Internal notes</ModalCaption>
                <p className="m-0 rounded-xl border border-[#E6ECEE] px-4 py-3 text-[15px] leading-normal [overflow-wrap:anywhere] whitespace-pre-wrap text-[#17334B]">
                    {account.notes || 'No notes added.'}
                </p>
            </div>
        </Modal>
    );
}
