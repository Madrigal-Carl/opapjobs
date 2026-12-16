import { usePage } from '@inertiajs/react';
import { Pause } from 'lucide-react';
import { useState } from 'react';
import {
    ModalField,
    ModalPerson,
    modalSelectClasses,
} from '@/components/modal';
import { ConfirmDialog } from '@/components/system/confirm-dialog';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import type { AccountRow } from '@/types/account';

/** Suspends an agency's only admin once one of its staff is picked to take over. */
export function AccountSuspendAdminDialog({
    account,
    busy,
    onClose,
    onConfirm,
}: {
    account: AccountRow;
    busy: boolean;
    onClose: () => void;
    onConfirm: (newAdminId: string) => void;
}) {
    const [newAdminId, setNewAdminId] = useState('');
    const { errors } = usePage().props;
    const candidates = account.admin_candidates ?? [];
    const agencyName = account.agency?.name ?? 'this agency';

    return (
        <ConfirmDialog
            open
            onOpenChange={(open) => {
                if (!open && !busy) {
                    onClose();
                }
            }}
            title="You can’t suspend this admin yet"
            description={
                candidates.length > 0
                    ? `First assign the admin role to a staff member of ${agencyName}.`
                    : `${agencyName} has no active staff to take over. Add or reactivate one first.`
            }
            consequences={
                candidates.length > 0
                    ? [
                          'The person you choose becomes the agency’s admin.',
                          `${account.name} becomes agency staff, is suspended and signed out.`,
                      ]
                    : undefined
            }
            confirmLabel="Assign and suspend"
            confirmDisabled={newAdminId === ''}
            destructive
            tone="amber"
            icon={Pause}
            busy={busy}
            data-testid="dialog-suspend-admin"
            onConfirm={() => onConfirm(newAdminId)}
        >
            <ModalPerson
                name={account.name}
                subtitle={`Agency admin · ${agencyName}`}
            />
            {candidates.length > 0 && (
                <ModalField
                    label="New admin"
                    htmlFor="new-admin"
                    error={errors.user_id}
                >
                    <Select
                        value={newAdminId}
                        onValueChange={setNewAdminId}
                        disabled={busy}
                    >
                        <SelectTrigger
                            id="new-admin"
                            aria-invalid={Boolean(errors.user_id)}
                            className={modalSelectClasses}
                            data-testid="select-new-admin"
                        >
                            <SelectValue placeholder="Choose a staff member" />
                        </SelectTrigger>
                        <SelectContent>
                            {candidates.map(({ id, name }) => (
                                <SelectItem key={id} value={String(id)}>
                                    {name}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </ModalField>
            )}
        </ConfirmDialog>
    );
}
