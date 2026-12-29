import { Head, router } from '@inertiajs/react';
import {
    Archive,
    ArchiveRestore,
    BriefcaseBusiness,
    Eye,
    Pause,
    Pencil,
    SearchX,
    ShieldOff,
    UserCheck,
    UserRoundPlus,
    Users,
    UserX,
} from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { AccountStatusBadge } from '@/components/dashboard/badges';
import { DashboardEmptyState } from '@/components/dashboard/empty-state';
import { KpiCard, KpiGrid } from '@/components/dashboard/kpi-card';
import { DashboardPage } from '@/components/dashboard/page';
import { PageHeader } from '@/components/dashboard/page-header';
import { AccountFormDialog } from '@/components/dashboard/accounts/account-form-dialog';
import { AccountRestoreDialog } from '@/components/dashboard/accounts/account-restore-dialog';
import { seatsAreFull } from '@/components/dashboard/accounts/account-seats-card';
import { AccountSuspendAdminDialog } from '@/components/dashboard/accounts/account-suspend-admin-dialog';
import { AccountViewDialog } from '@/components/dashboard/accounts/account-view-dialog';
import {
    DataTable,
    DataTableField,
    DataTableRefreshButton,
    DataTableSearch,
    DataTableSelect,
    DataTableToolbar,
    type Column,
} from '@/components/dashboard/data-table';
import { agencyColumn } from '@/components/system/agency-column';
import { ConfirmDialog } from '@/components/system/confirm-dialog';
import {
    SystemRowMenu,
    type SystemRowAction,
} from '@/components/system/system-row-menu';
import { Switch } from '@/components/ui/switch';
import { useServerTable } from '@/hooks/use-server-table';
import { accounts as accountsRoute } from '@/routes/dashboard';
import {
    archive as archiveAccountRoute,
    restore as restoreAccountRoute,
    status as accountStatusRoute,
} from '@/routes/dashboard/accounts';
import { accounts as systemAccounts } from '@/routes/dashboard/system';
import { resetTwoFactor as resetTwoFactorRoute } from '@/routes/dashboard/system/accounts';
import {
    ACCOUNT_ROLE_LABELS,
    type AccountAgency,
    type AccountRow,
    type AccountSeats,
    type AccountStatus,
} from '@/types/account';
import type { Paginated } from '@/types/pagination';

const statusOptions = [
    { value: 'all', label: 'All status' },
    { value: 'active', label: 'Active' },
    { value: 'suspended', label: 'Suspended' },
    { value: 'archived', label: 'Archived' },
];

const roleOptions = [
    { value: 'all', label: 'All roles' },
    { value: 'admin', label: ACCOUNT_ROLE_LABELS.admin },
    { value: 'agency', label: ACCOUNT_ROLE_LABELS.agency },
];

const ACCENT_BY_STATUS: Record<AccountStatus, 'amber' | 'red' | 'neutral'> = {
    active: 'amber',
    suspended: 'red',
    archived: 'neutral',
};

const DEFAULT_FILTERS = {
    q: null as string | null,
    status: null as string | null,
    role: null as string | null,
    per_page: 10,
};
const TABLE_PROPS = ['staff', 'filters'];

const accountColumns: Column<AccountRow>[] = [
    {
        key: 'staff',
        header: 'Staff member',
        width: '23%',
        cell: (account) => (
            <span className="font-bold text-[#102A43]">{account.name}</span>
        ),
    },
    {
        key: 'email',
        header: 'Email',
        width: '33%',
        cell: (account) => <span className="break-all">{account.email}</span>,
    },
    {
        key: 'jobsCreated',
        header: 'Jobs created',
        width: '13%',
        align: 'center',
        className: 'text-center',
        cell: (account) => (
            <span className="tabular-nums">{account.jobs_created}</span>
        ),
    },
    {
        key: 'status',
        header: 'Status',
        width: '13%',
        cell: (account) => <AccountStatusBadge status={account.status} />,
    },
];

/** The admin's columns with the account's agency and role after the name, re-spaced to fit. */
const SYSTEM_WIDTHS = ['18%', '19%', '12%', '24%', '11%', '10%'];
const [staffColumn, ...otherColumns] = accountColumns;
const systemColumns: Column<AccountRow>[] = [
    staffColumn,
    agencyColumn,
    {
        key: 'role',
        header: 'Role',
        cell: ({ role }: AccountRow) =>
            role ? ACCOUNT_ROLE_LABELS[role] : null,
    },
    ...otherColumns,
].map((column, index) => ({ ...column, width: SYSTEM_WIDTHS[index] }));

function AccountRowMenu({
    account,
    noun,
    onView,
    onEdit,
    onResetTwoFactor,
    onArchive,
    onRestore,
}: {
    account: AccountRow;
    noun: 'staff' | 'account';
    onView: () => void;
    onEdit: () => void;
    onResetTwoFactor: () => void;
    onArchive: () => void;
    onRestore: () => void;
}) {
    const actions: SystemRowAction[] = [
        {
            label: 'View details',
            icon: Eye,
            testId: `button-view-staff-${account.id}`,
            onSelect: onView,
        },
    ];

    if (account.status === 'archived') {
        actions.push({
            label: `Restore ${noun}`,
            icon: ArchiveRestore,
            testId: `button-restore-staff-${account.id}`,
            onSelect: onRestore,
        });
    } else {
        actions.push({
            label: `Edit ${noun}`,
            icon: Pencil,
            testId: `button-edit-staff-${account.id}`,
            onSelect: onEdit,
        });

        if (account.two_factor_enabled) {
            actions.push({
                label: 'Reset two-factor',
                icon: ShieldOff,
                testId: `button-reset-two-factor-${account.id}`,
                onSelect: onResetTwoFactor,
            });
        }

        if (!account.is_agency_admin) {
            actions.push({
                label: `Archive ${noun}`,
                icon: Archive,
                testId: `button-archive-staff-${account.id}`,
                destructive: true,
                hint: 'Archiving frees their staff seat',
                onSelect: onArchive,
            });
        }
    }

    return (
        <SystemRowMenu
            label={`Actions for ${account.name}`}
            testId={`button-staff-actions-${account.id}`}
            actions={actions}
        />
    );
}

/**
 * Staff accounts, shared by an agency's admin and the superadmin. The
 * superadmin (who is sent `agencies`) also sees each account's agency and role.
 */
export default function DashboardAccounts({
    staff,
    filters,
    kpis,
    seats,
    canManageAccounts,
    agencies = null,
}: {
    staff: Paginated<AccountRow>;
    filters: typeof DEFAULT_FILTERS;
    kpis?: {
        total_staff: number;
        active: number;
        suspended: number;
        jobs_created: number;
    };
    /** The admin's own agency's seats; null for a superadmin. */
    seats: AccountSeats | null;
    canManageAccounts: boolean;
    agencies?: AccountAgency[] | null;
}) {
    const currentPage = staff.meta?.current_page ?? 1;
    const isSystem = agencies !== null;
    const noun = isSystem ? 'account' : 'staff';

    const table = useServerTable({
        url: (isSystem ? systemAccounts() : accountsRoute()).url,
        filters,
        page: currentPage,
        defaults: DEFAULT_FILTERS,
        only: TABLE_PROPS,
    });

    /** The add / edit modal: an account to edit, or null to add one. */
    const [form, setForm] = useState<{ account: AccountRow | null } | null>(
        null,
    );
    const [viewing, setViewing] = useState<AccountRow | null>(null);
    const [toSuspend, setToSuspend] = useState<AccountRow | null>(null);
    const [toArchive, setToArchive] = useState<AccountRow | null>(null);
    const [toRestore, setToRestore] = useState<AccountRow | null>(null);
    const [toResetTwoFactor, setToResetTwoFactor] = useState<AccountRow | null>(
        null,
    );
    const [busyId, setBusyId] = useState<number | null>(null);

    const isFiltered =
        Boolean((table.values.q ?? '').trim()) ||
        (table.values.status ?? null) !== null ||
        (table.values.role ?? null) !== null;

    const change = (
        account: AccountRow,
        url: string,
        data: Record<string, string>,
        onSuccess: () => void,
        method: 'patch' | 'post' = 'patch',
    ) => {
        if (busyId !== null || !canManageAccounts) {
            return;
        }

        setBusyId(account.id);
        router[method](url, data, {
            preserveScroll: true,
            onSuccess,
            onError: ({ two_factor }) => {
                if (two_factor) {
                    toast.error(two_factor);
                }
            },
            onFinish: () => setBusyId(null),
        });
    };

    const changeStatus = (
        account: AccountRow,
        status: AccountStatus,
        data: Record<string, string> = {},
    ) =>
        change(
            account,
            accountStatusRoute(account.id).url,
            { status, ...data },
            () => setToSuspend(null),
        );

    const seatsFull = seatsAreFull(seats);

    return (
        <>
            <Head title="Accounts" />
            <DashboardPage>
                <PageHeader
                    title="Accounts"
                    subtitle={
                        isSystem
                            ? 'Every agency’s admin and staff accounts.'
                            : 'Add staff members, update their details, and manage account status.'
                    }
                    action={{
                        label: `Add ${noun}`,
                        icon: UserRoundPlus,
                        onClick: () => setForm({ account: null }),
                        disabled: !canManageAccounts || seatsFull,
                        title:
                            seats && seatsFull && canManageAccounts
                                ? `${seats.used} of ${seats.limit} seats used`
                                : undefined,
                        testId: 'button-add-staff',
                    }}
                />
                <KpiGrid>
                    <KpiCard
                        label={isSystem ? 'Total Accounts' : 'Total Staff'}
                        value={kpis?.total_staff ?? 0}
                        loading={!kpis}
                        caption={
                            seats && seats.limit > 0
                                ? `${seats.used} of ${seats.limit} seats used`
                                : isSystem
                                  ? 'Agency admins and staff'
                                  : 'All staff accounts'
                        }
                        icon={Users}
                        tone="blue"
                    />
                    <KpiCard
                        label="Active"
                        value={kpis?.active ?? 0}
                        loading={!kpis}
                        caption="Can sign in to the workspace"
                        icon={UserCheck}
                        tone="emerald"
                    />
                    <KpiCard
                        label="Suspended"
                        value={kpis?.suspended ?? 0}
                        loading={!kpis}
                        caption="Access temporarily disabled"
                        icon={UserX}
                        tone="red"
                    />
                    <KpiCard
                        label="Jobs Created"
                        value={kpis?.jobs_created ?? 0}
                        loading={!kpis}
                        caption="Posted by all staff"
                        icon={BriefcaseBusiness}
                        tone="violet"
                    />
                </KpiGrid>
                <DataTable<AccountRow>
                    columns={isSystem ? systemColumns : accountColumns}
                    data={staff.data ?? []}
                    loading={table.loading}
                    getRowId={(account) => String(account.id)}
                    getRowTestId={(account) => `row-staff-${account.id}`}
                    getRowAccent={(account) => ACCENT_BY_STATUS[account.status]}
                    renderRowActions={(account) => (
                        <div className="flex items-center justify-end gap-2">
                            {canManageAccounts &&
                            account.status !== 'archived' ? (
                                <Switch
                                    checked={account.status === 'active'}
                                    aria-label={
                                        account.status === 'active'
                                            ? `Suspend ${account.name}`
                                            : `Reactivate ${account.name}`
                                    }
                                    data-testid={`toggle-staff-status-${account.id}`}
                                    disabled={busyId === account.id}
                                    onCheckedChange={(checked) =>
                                        checked
                                            ? changeStatus(account, 'active')
                                            : setToSuspend(account)
                                    }
                                />
                            ) : null}
                            {canManageAccounts && (
                                <AccountRowMenu
                                    account={account}
                                    noun={noun}
                                    onView={() => setViewing(account)}
                                    onEdit={() => setForm({ account })}
                                    onResetTwoFactor={() =>
                                        setToResetTwoFactor(account)
                                    }
                                    onArchive={() => setToArchive(account)}
                                    onRestore={() => setToRestore(account)}
                                />
                            )}
                        </div>
                    )}
                    toolbar={
                        <DataTableToolbar data-testid="accounts-table-toolbar">
                            <DataTableField
                                label="Search"
                                htmlFor="filter-search-accounts"
                                className="flex-[3_1_300px]"
                            >
                                <DataTableSearch
                                    id="filter-search-accounts"
                                    value={table.values.q ?? ''}
                                    onChange={(value) =>
                                        table.setFilter(
                                            'q',
                                            value === '' ? null : value,
                                        )
                                    }
                                    placeholder={
                                        isSystem
                                            ? 'Search name, email or agency'
                                            : 'Search by name or email'
                                    }
                                    className="w-full"
                                    data-testid="input-search-accounts"
                                />
                            </DataTableField>
                            <DataTableField
                                label="Status"
                                htmlFor="filter-status-accounts"
                            >
                                <DataTableSelect<string>
                                    id="filter-status-accounts"
                                    value={
                                        (table.values.status ?? 'all') as string
                                    }
                                    onValueChange={(value) =>
                                        table.setFilter(
                                            'status',
                                            value === 'all' ? null : value,
                                        )
                                    }
                                    options={statusOptions}
                                    ariaLabel="Filter by status"
                                    data-testid="select-staff-status-filter"
                                />
                            </DataTableField>
                            {isSystem && (
                                <DataTableField
                                    label="Role"
                                    htmlFor="filter-role-accounts"
                                >
                                    <DataTableSelect<string>
                                        id="filter-role-accounts"
                                        value={table.values.role ?? 'all'}
                                        onValueChange={(value) =>
                                            table.setFilter(
                                                'role',
                                                value === 'all' ? null : value,
                                            )
                                        }
                                        options={roleOptions}
                                        ariaLabel="Filter by role"
                                        data-testid="select-account-role-filter"
                                    />
                                </DataTableField>
                            )}
                            <DataTableRefreshButton
                                onClick={() => table.reset()}
                                data-testid="button-refresh-accounts"
                            />
                        </DataTableToolbar>
                    }
                    pagination={{
                        page: staff.meta?.current_page ?? 1,
                        totalPages: staff.meta?.last_page ?? 1,
                        onPageChange: table.setPage,
                        alwaysShow: true,
                        label: 'Staff accounts pagination',
                        testIdPrefix: 'accounts-pagination',
                    }}
                    emptyState={
                        <DashboardEmptyState
                            icon={isFiltered ? SearchX : Users}
                            title={
                                isFiltered
                                    ? 'No accounts match your filters'
                                    : 'No accounts yet'
                            }
                            message={
                                isFiltered
                                    ? 'Try adjusting your search or filters.'
                                    : 'Add the first account to get started.'
                            }
                            onReset={isFiltered ? table.reset : undefined}
                        />
                    }
                />
            </DashboardPage>
            {form && (
                <AccountFormDialog
                    account={form.account}
                    agencies={agencies}
                    seats={seats}
                    onClose={() => setForm(null)}
                />
            )}
            {viewing && (
                <AccountViewDialog
                    account={viewing}
                    onClose={() => setViewing(null)}
                    onEdit={
                        viewing.status === 'archived'
                            ? undefined
                            : () => {
                                  setViewing(null);
                                  setForm({ account: viewing });
                              }
                    }
                    onArchive={
                        viewing.status === 'archived' || viewing.is_agency_admin
                            ? undefined
                            : () => {
                                  setViewing(null);
                                  setToArchive(viewing);
                              }
                    }
                />
            )}
            <ConfirmDialog
                open={toSuspend !== null && !toSuspend.is_agency_admin}
                onOpenChange={(open) => {
                    if (!open && busyId === null) {
                        setToSuspend(null);
                    }
                }}
                title="Suspend this account?"
                description={`${toSuspend?.name ?? 'This person'} will be signed out and lose access to the dashboard.`}
                confirmLabel="Suspend"
                destructive
                tone="amber"
                icon={Pause}
                busy={busyId !== null}
                data-testid="dialog-suspend-staff"
                onConfirm={() =>
                    toSuspend && changeStatus(toSuspend, 'suspended')
                }
            />
            {toSuspend?.is_agency_admin && (
                <AccountSuspendAdminDialog
                    account={toSuspend}
                    busy={busyId !== null}
                    onClose={() => setToSuspend(null)}
                    onConfirm={(newAdminId) =>
                        changeStatus(toSuspend, 'suspended', {
                            user_id: newAdminId,
                        })
                    }
                />
            )}
            <ConfirmDialog
                open={toArchive !== null}
                onOpenChange={(open) => {
                    if (!open && busyId === null) {
                        setToArchive(null);
                    }
                }}
                title="Archive this account?"
                description={`${toArchive?.name ?? 'This person'} can no longer sign in and leaves the staff list.`}
                consequences={[
                    'Their staff seat becomes free.',
                    'Their job posts and application history are kept.',
                    'You can restore them from the Archived filter if a seat is free.',
                ]}
                confirmLabel="Archive"
                destructive
                busy={busyId !== null}
                data-testid="dialog-archive-staff"
                onConfirm={() =>
                    toArchive &&
                    change(
                        toArchive,
                        archiveAccountRoute(toArchive.id).url,
                        {},
                        () => setToArchive(null),
                    )
                }
            />
            <ConfirmDialog
                open={toResetTwoFactor !== null}
                onOpenChange={(open) => {
                    if (!open && busyId === null) {
                        setToResetTwoFactor(null);
                    }
                }}
                title="Reset two-factor sign-in?"
                description={`First call ${toResetTwoFactor?.name ?? 'this person'} on a number you already know, and make sure it’s really them asking.`}
                consequences={[
                    'They are signed out everywhere.',
                    'They sign in with their password and set up two-factor again.',
                    'They get an email saying it was reset.',
                ]}
                confirmLabel="Reset two-factor"
                tone="amber"
                icon={ShieldOff}
                busy={busyId !== null}
                data-testid="dialog-reset-two-factor"
                onConfirm={() =>
                    toResetTwoFactor &&
                    change(
                        toResetTwoFactor,
                        resetTwoFactorRoute(toResetTwoFactor.id).url,
                        {},
                        () => setToResetTwoFactor(null),
                        'post',
                    )
                }
            />
            {toRestore && (
                <AccountRestoreDialog
                    account={toRestore}
                    seats={
                        agencies
                            ? agencies.find(
                                  ({ id }) => id === toRestore.agency?.id,
                              )?.seats
                            : seats
                    }
                    busy={busyId !== null}
                    onClose={() => setToRestore(null)}
                    onConfirm={() =>
                        change(
                            toRestore,
                            restoreAccountRoute(toRestore.id).url,
                            {},
                            () => setToRestore(null),
                        )
                    }
                />
            )}
        </>
    );
}

DashboardAccounts.layout = {
    breadcrumbs: [{ title: 'Accounts', href: accountsRoute() }],
};
