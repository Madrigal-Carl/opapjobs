import { ArchiveRestore } from 'lucide-react';
import {
    AccountSeatsCard,
    seatsAreFull,
} from '@/components/dashboard/accounts/account-seats-card';
import { ModalPerson } from '@/components/modal';
import { ConfirmDialog } from '@/components/system/confirm-dialog';
import type { AccountRow, AccountSeats } from '@/types/account';

/** Confirms bringing an archived account back, or explains that no staff seat is free. */
export function AccountRestoreDialog({
    account,
    seats,
    busy,
    onClose,
    onConfirm,
}: {
    account: AccountRow;
    seats?: AccountSeats | null;
    busy: boolean;
    onClose: () => void;
    onConfirm: () => void;
}) {
    const full = seatsAreFull(seats);

    return (
        <ConfirmDialog
            open
            onOpenChange={(open) => {
                if (!open && !busy) {
                    onClose();
                }
            }}
            title={full ? 'No staff seat is free' : 'Restore this account?'}
            description={
                full
                    ? // Only a superadmin, who is sent the agency, can raise the limit.
                      account.agency
                        ? 'Archive another account or raise the seat limit, then restore this one.'
                        : 'Archive another account, then restore this one.'
                    : 'They return to the staff list and take one staff seat.'
            }
            confirmLabel="Restore"
            confirmDisabled={full}
            tone={full ? 'amber' : 'teal'}
            icon={ArchiveRestore}
            busy={busy}
            data-testid="dialog-restore-account"
            onConfirm={onConfirm}
        >
            <ModalPerson
                name={account.name}
                subtitle={account.agency?.name ?? account.email}
            />
            <AccountSeatsCard seats={seats} />
        </ConfirmDialog>
    );
}
