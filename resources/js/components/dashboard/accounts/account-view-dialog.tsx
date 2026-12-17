import { UserRound } from 'lucide-react';
import { AccountStatusBadge } from '@/components/dashboard/badges';
import {
    ModalCaption,
    ModalDetails,
    ModalPerson,
    ModalTimeline,
} from '@/components/modal';
import {
    EntitySheet,
    SheetDetailActions,
} from '@/components/system/entity-sheet';
import { ACCOUNT_ROLE_LABELS, type AccountRow } from '@/types/account';

const dateFormat = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
});

const formatDate = (value?: string | null) =>
    value ? dateFormat.format(new Date(value)) : null;

/**
 * One account in full, shared by an agency's admin and the superadmin. The
 * admin sees contact details, jobs and internal notes; the superadmin sees
 * the role, who created the account and its recent activity.
 */
export function AccountViewDialog({
    account,
    onClose,
    onEdit,
    onArchive,
}: {
    account: AccountRow;
    onClose: () => void;
    /** Left out when the account can't be edited. */
    onEdit?: () => void;
    /** Left out when the account can't be archived. */
    onArchive?: () => void;
}) {
    const { role, agency, activity = [] } = account;
    const status = {
        label: 'Status',
        value: <AccountStatusBadge status={account.status} />,
    };
    const lastSignIn = {
        label: 'Last sign-in',
        value: formatDate(account.last_login_at) ?? 'Never',
    };
    const created = formatDate(account.created_at) ?? 'Unknown';

    return (
        <EntitySheet
            open
            onOpenChange={(open) => {
                if (!open) {
                    onClose();
                }
            }}
            tone="navy"
            icon={UserRound}
            title="Account details"
            description={
                role
                    ? 'Who this is, what they can do and what they did last.'
                    : 'Contact details, sign-ins and your notes.'
            }
            footerSpread
            data-testid="dialog-view-account"
            footer={
                <SheetDetailActions
                    onClose={onClose}
                    onArchive={onArchive}
                    onEdit={onEdit}
                    editLabel="Edit account"
                    data-testid="button-view-account"
                />
            }
        >
            <ModalPerson
                large
                name={account.name}
                subtitle={
                    role
                        ? `${ACCOUNT_ROLE_LABELS[role]} · ${agency?.name}`
                        : ACCOUNT_ROLE_LABELS.agency
                }
            />

            <ModalDetails
                labelWidth={150}
                rows={
                    role
                        ? [
                              status,
                              { label: 'Email', value: account.email },
                              {
                                  label: 'Role',
                                  value: ACCOUNT_ROLE_LABELS[role],
                              },
                              lastSignIn,
                              {
                                  label: 'Created',
                                  value: account.created_by
                                      ? `${created} by ${account.created_by}`
                                      : created,
                              },
                          ]
                        : [
                              status,
                              { label: 'Work email', value: account.email },
                              {
                                  label: 'Mobile number',
                                  value: account.phone ?? 'Not provided',
                              },
                              {
                                  label: 'Jobs created',
                                  value: account.jobs_created.toLocaleString(
                                      'en-US',
                                  ),
                              },
                              lastSignIn,
                              { label: 'Date added', value: created },
                          ]
                }
            />

            {account.is_agency_admin && (
                <p
                    className="m-0 rounded-xl border border-[#E6ECEE] bg-[#F9FBFB] px-4 py-3 text-[15px] text-[#17334B]"
                    data-testid="note-sole-admin"
                >
                    {`This is the only admin of ${agency?.name}. To suspend them, you’ll choose a staff member to take over.`}
                </p>
            )}

            {activity.length > 0 && (
                <ModalTimeline
                    caption="Recent activity"
                    items={activity.map((entry) => ({
                        key: entry.id,
                        title: entry.title,
                        meta: formatDate(entry.created_at),
                    }))}
                />
            )}

            {!role && (
                <div>
                    <ModalCaption>Internal notes</ModalCaption>
                    <p className="m-0 rounded-xl border border-[#E6ECEE] px-4 py-3 text-[15px] leading-normal [overflow-wrap:anywhere] whitespace-pre-wrap text-[#17334B]">
                        {account.notes || 'No notes added.'}
                    </p>
                </div>
            )}
        </EntitySheet>
    );
}
