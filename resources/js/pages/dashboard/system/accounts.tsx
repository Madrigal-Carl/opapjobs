import { Head } from '@inertiajs/react';
import {
    Archive,
    ArchiveRestore,
    Building2,
    Eye,
    Pause,
    Pencil,
    Play,
    SearchX,
    ShieldAlert,
    ShieldCheck,
    UserPlus,
    UserRound,
    Users,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import type { StatusPillTone } from '@/components/dashboard/badges';
import { StatusPill } from '@/components/dashboard/badges';
import { DashboardEmptyState } from '@/components/dashboard/empty-state';
import { FilterChip } from '@/components/dashboard/filter-chip';
import { KpiCard, KpiGrid } from '@/components/system/system-kpi-card';
import { DashboardPage } from '@/components/dashboard/page';
import type { Column } from '@/components/dashboard/data-table';
import {
    DataTable,
    DataTableField,
    DataTableRefreshButton,
    DataTableSearch,
    DataTableSelect,
    DataTableToolbar,
} from '@/components/dashboard/data-table';
import { ConfirmDialog } from '@/components/system/confirm-dialog';
import {
    ModalDetails,
    ModalField,
    modalInputClasses,
    ModalPerson,
    ModalSection,
    modalSelectClasses,
    ModalTimeline,
} from '@/components/modal';
import {
    EntitySheet,
    SheetDetailActions,
    SheetSaveActions,
} from '@/components/system/entity-sheet';
import { LockedField } from '@/components/system/locked-field';
import { FlagPhoneField } from '@/components/ui/flag-phone-field';
import { SeatMeter } from '@/components/system/seat-meter';
import { PageHeader } from '@/components/dashboard/page-header';
import type { SystemRowAction } from '@/components/system/system-row-menu';
import { SystemRowMenu } from '@/components/system/system-row-menu';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useFormChanges } from '@/hooks/use-form-changes';
import {
    agencyAdmin,
    agencySeatsUsed,
    isDuplicateEmail,
    visibleAgencies,
} from '@/data/system/selectors';
import type { SystemState } from '@/data/system/store';
import {
    commitSystemChange,
    popAuditEntry,
    updateSystemState,
    useSystemState,
} from '@/data/system/store';
import type {
    AgencyRecord,
    AuditChange,
    UserRecord,
    UserRole,
} from '@/data/system/types';
import * as system from '@/routes/dashboard/system';
import { auditActionLabel } from '@/data/system/helpers';
import { plural } from '@/lib/format';
import { useResetPageOnChange, useUrlState } from '@/hooks/use-url-state';

/**
 * Accounts — every person with a sign-in, and the Agency they belong to.
 *
 * The one screen a superadmin lands on for user accounts: search, role and
 * status filters, a sort, and a row menu offering only the
 * reversible verbs. Create and edit happen in a right-hand sheet with dirty
 * tracking; the business rules from docs §2 and §7.1 are surfaced inline
 * rather than failing silently:
 *
 * - a user has exactly one role;
 * - `admin` and `agency` accounts must pick an Agency;
 * - an Agency has exactly one `admin`, so a second admin is refused with
 *   the way out, and its only admin can never be suspended or archived;
 * - the admin and each `agency` staff member count toward `agency_user_limit`.
 */

const PER_PAGE = 10;

type AccountDisplayStatus = 'active' | 'suspended' | 'archived';
type StatusFilter = 'all' | AccountDisplayStatus;
type RoleFilter = 'all' | UserRole;
type SortKey = 'name' | 'newest' | 'active';

type AccountForm = {
    name: string;
    email: string;
    role: UserRole;
    agencyId: number | null;
    phone: string;
};

type FormErrors = {
    name: string | null;
    email: string | null;
    role: string | null;
    agency: string | null;
};

const ROLE_LABELS: Record<UserRole, string> = {
    superadmin: 'Superadmin',
    admin: 'Agency admin',
    agency: 'Agency staff',
    applicant: 'Applicant',
};

const ACCOUNT_STATUS_LABELS: Record<AccountDisplayStatus, string> = {
    active: 'Active',
    suspended: 'Suspended',
    archived: 'Archived',
};

const STATUS_TONE: Record<AccountDisplayStatus, StatusPillTone> = {
    active: 'success',
    suspended: 'warning',
    archived: 'neutral',
};

const ACCENT: Record<AccountDisplayStatus, 'teal' | 'amber' | 'neutral'> = {
    active: 'teal',
    suspended: 'amber',
    archived: 'neutral',
};

const FORM_ROLE_OPTIONS = [
    { value: 'superadmin', label: 'Superadmin' },
    { value: 'admin', label: 'Agency admin' },
    { value: 'agency', label: 'Agency staff' },
    { value: 'applicant', label: 'Applicant' },
];

const ROLE_FILTER_OPTIONS = [
    { value: 'all', label: 'All roles' },
    ...FORM_ROLE_OPTIONS,
];

/* `all` deliberately excludes archived — archive removes a record from lists. */
const STATUS_OPTIONS = [
    { value: 'all', label: 'Active and suspended' },
    { value: 'active', label: 'Active' },
    { value: 'suspended', label: 'Suspended' },
    { value: 'archived', label: 'Archived' },
];

const SORT_OPTIONS = [
    { value: 'name', label: 'Name A–Z' },
    { value: 'newest', label: 'Newest first' },
    { value: 'active', label: 'Recently active' },
];

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const dateFormat = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
});

const lastActiveFormat = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
});

/** Display status for an account, mirroring `agencyDisplayStatus`. */
function accountDisplayStatus(account: UserRecord): AccountDisplayStatus {
    if (account.deletedAt !== null) {
        return 'archived';
    }

    if (account.suspendedAt !== null) {
        return 'suspended';
    }

    return 'active';
}

function agencyOf(
    state: SystemState,
    account: UserRecord,
): AgencyRecord | undefined {
    if (account.agencyId === null) {
        return undefined;
    }

    return state.agencies.find((agency) => agency.id === account.agencyId);
}

function agencyName(state: SystemState, agencyId: number | null): string {
    if (agencyId === null) {
        return '—';
    }

    return (
        state.agencies.find((agency) => agency.id === agencyId)?.agencyName ??
        '—'
    );
}

/**
 * True when this account is the one `admin` of a live Agency. The console
 * never offers Suspend or Archive for such an account: an Agency always
 * has exactly one admin, so archiving it would leave the Agency headless.
 */
function isSoleAdmin(state: SystemState, account: UserRecord): boolean {
    if (account.role !== 'admin' || account.agencyId === null) {
        return false;
    }

    const agency = state.agencies.find(
        (entry) => entry.id === account.agencyId,
    );

    if (!agency || agency.deletedAt !== null) {
        return false;
    }

    return agencyAdmin(state, agency.id)?.id === account.id;
}

/** Whether the account holds a seat, matching `agencySeatsUsed`: the admin or staff, not suspended or archived. */
function countsTowardSeat(
    account: UserRecord | null,
    agencyId: number,
): boolean {
    return (
        account !== null &&
        (account.role === 'agency' || account.role === 'admin') &&
        account.agencyId === agencyId &&
        account.suspendedAt === null &&
        account.deletedAt === null
    );
}

/** Live (non-archived) job posts authored by one account. */
function countJobPostsBy(state: SystemState, userId: number): number {
    return state.jobPosts.filter(
        (post) => post.postedByUserId === userId && post.status !== 'archived',
    ).length;
}

/**
 * Inline errors for the account form. Every rule from docs §2 and §7.1 is
 * explained with the way out rather than silently blocking the save.
 */
function validateAccountForm(
    state: SystemState,
    values: AccountForm,
    account: UserRecord | null,
): FormErrors | null {
    const errors: FormErrors = {
        name: null,
        email: null,
        role: null,
        agency: null,
    };

    const name = values.name.trim();
    const email = values.email.trim();

    if (name === '') {
        errors.name = 'Enter a name.';
    }

    if (email === '') {
        errors.email = 'Enter an email address.';
    } else if (!EMAIL_PATTERN.test(email)) {
        errors.email = 'Enter a valid email address, like name@example.com.';
    } else if (isDuplicateEmail(state, email, account?.id)) {
        errors.email = 'An account with this email already exists.';
    }

    const needsAgency = values.role === 'admin' || values.role === 'agency';
    const targetAgency =
        values.agencyId === null
            ? undefined
            : state.agencies.find((agency) => agency.id === values.agencyId);

    if (needsAgency && values.agencyId === null) {
        errors.agency =
            values.role === 'admin'
                ? 'Pick the Agency this account will administer.'
                : 'Pick the Agency this account belongs to.';
    } else if (needsAgency && targetAgency === undefined) {
        errors.agency = 'That Agency is no longer available. Pick another one.';
    }

    // One admin per Agency (§2.2): refuse a second admin with the way out.
    if (values.role === 'admin' && targetAgency !== undefined) {
        const existing = agencyAdmin(state, targetAgency.id);

        if (existing !== undefined && existing.id !== account?.id) {
            errors.agency = `${targetAgency.agencyName} already has an admin — replace it from that Agency's detail page.`;
        }
    }

    // Never strip the last admin of a live Agency.
    if (
        account !== null &&
        account.role === 'admin' &&
        account.agencyId !== null
    ) {
        const agency = state.agencies.find(
            (entry) => entry.id === account.agencyId,
        );

        if (
            agency !== undefined &&
            agency.deletedAt === null &&
            agencyAdmin(state, agency.id)?.id === account.id
        ) {
            const staysAdmin =
                values.role === 'admin' && values.agencyId === agency.id;

            if (!staysAdmin) {
                const message = `${agency.agencyName} would be left without an admin. An Agency always has exactly one — replace it from that Agency's detail page.`;

                if (values.role !== 'admin') {
                    errors.role = errors.role ?? message;
                } else {
                    errors.agency = errors.agency ?? message;
                }
            }
        }
    }

    // Staff seats are capped; only a save that consumes a new seat at a
    // full Agency is refused (editing a suspended account frees none).
    const willCountTowardSeat =
        values.role === 'agency' &&
        (account === null ||
            (account.suspendedAt === null && account.deletedAt === null));

    if (
        errors.agency === null &&
        willCountTowardSeat &&
        targetAgency !== undefined &&
        !countsTowardSeat(account, targetAgency.id)
    ) {
        const used = agencySeatsUsed(state, targetAgency.id);

        if (used >= targetAgency.agencyUserLimit) {
            errors.agency = `${targetAgency.agencyName} is at its staff-seat limit (${used} of ${targetAgency.agencyUserLimit}). Raise the limit on that Agency's detail page before adding another agency staff account.`;
        }
    }

    return errors.name === null &&
        errors.email === null &&
        errors.role === null &&
        errors.agency === null
        ? null
        : errors;
}

/**
 * Applies a patch to one account, writes its audit row, and offers Undo.
 *
 * Undo does not commit a second audit entry — it restores the original field
 * values and drops the entry this call just wrote, so a change that was
 * reversed within the toast's window never appears to have happened.
 */
function mutateAccount(
    account: UserRecord,
    options: {
        action: string;
        changes: AuditChange[];
        patch: Partial<UserRecord>;
        undo: Partial<UserRecord>;
        message: string;
    },
): void {
    commitSystemChange({
        action: options.action,
        subjectType: 'user',
        subjectId: account.id,
        subjectLabel: account.name,
        changes: options.changes,
        apply: (current) => ({
            ...current,
            accounts: current.accounts.map((entry) =>
                entry.id === account.id
                    ? { ...entry, ...options.patch }
                    : entry,
            ),
        }),
    });

    toast.success(options.message, {
        duration: 6000,
        action: {
            label: 'Undo',
            onClick: () => {
                updateSystemState((current) => ({
                    ...current,
                    accounts: current.accounts.map((entry) =>
                        entry.id === account.id
                            ? { ...entry, ...options.undo }
                            : entry,
                    ),
                }));
                popAuditEntry();
            },
        },
    });
}

/** Read-only details modal for one account. */
function AccountDetailSheet({
    account,
    state,
    onClose,
    onEdit,
    onArchive,
}: {
    account: UserRecord;
    state: SystemState;
    onClose: () => void;
    onEdit: () => void;
    onArchive: () => void;
}) {
    const agency = agencyOf(state, account);
    const status = accountDisplayStatus(account);
    const soleAdmin = isSoleAdmin(state, account);
    const archived = account.deletedAt !== null;
    const creator = state.accounts.find(
        (user) => user.id === account.createdByUserId,
    );
    const recent = state.audit
        .filter((entry) => entry.actorUserId === account.id)
        .slice(0, 3);

    const soleAdminNote =
        soleAdmin && agency !== undefined
            ? `“${agency.agencyName}” has exactly one admin, so this account cannot be suspended or archived while the Agency is live. Replace its admin from that Agency's detail page instead.`
            : null;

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
            description="Who this is, what they can do and what they did last."
            footerSpread
            data-testid="sheet-account-detail"
            footer={
                <SheetDetailActions
                    onClose={onClose}
                    onArchive={archived || soleAdmin ? undefined : onArchive}
                    onEdit={archived ? undefined : onEdit}
                    editLabel="Edit account"
                />
            }
        >
            <ModalPerson
                large
                name={account.name}
                subtitle={
                    agency === undefined
                        ? ROLE_LABELS[account.role]
                        : `${ROLE_LABELS[account.role]} · ${agency.agencyName}`
                }
            />

            <ModalDetails
                labelWidth={130}
                rows={[
                    {
                        label: 'Status',
                        value: (
                            <StatusPill
                                tone={STATUS_TONE[status]}
                                className="h-7 rounded-full px-2.5 text-[13px]"
                            >
                                {ACCOUNT_STATUS_LABELS[status]}
                            </StatusPill>
                        ),
                    },
                    { label: 'Email', value: account.email },
                    { label: 'Role', value: ROLE_LABELS[account.role] },
                    {
                        label: 'Last sign-in',
                        value:
                            account.lastActiveAt === null
                                ? 'Never'
                                : dateFormat.format(
                                      new Date(account.lastActiveAt),
                                  ),
                    },
                    {
                        label: 'Created',
                        value: `${dateFormat.format(new Date(account.createdAt))}${creator ? ` by ${creator.name}` : ''}`,
                    },
                ]}
            />

            {soleAdminNote && (
                <p
                    className="m-0 rounded-xl border border-[#E6ECEE] bg-[#F9FBFB] px-4 py-3 text-[15px] text-[#17334B]"
                    data-testid="note-sole-admin"
                >
                    {soleAdminNote}
                </p>
            )}

            {recent.length > 0 && (
                <ModalTimeline
                    caption="Recent activity"
                    items={recent.map((entry) => ({
                        key: entry.id,
                        title: `${auditActionLabel(entry.action)} ${entry.subjectLabel}`,
                        meta: dateFormat.format(new Date(entry.createdAt)),
                    }))}
                />
            )}
        </EntitySheet>
    );
}

/** Create/edit sheet for one account, with dirty tracking and inline errors. */
function AccountFormSheet({
    account,
    state,
    onClose,
}: {
    account: UserRecord | null;
    state: SystemState;
    onClose: () => void;
}) {
    const { values, setValue, isDirty } = useFormChanges<AccountForm>({
        name: account?.name ?? '',
        email: account?.email ?? '',
        role: account?.role ?? 'agency',
        agencyId: account?.agencyId ?? null,
        phone: account?.phone ?? '',
    });
    const [errors, setErrors] = useState<FormErrors>({
        name: null,
        email: null,
        role: null,
        agency: null,
    });

    const agencies = useMemo(
        () => visibleAgencies(state.agencies),
        [state.agencies],
    );

    const needsAgency = values.role === 'admin' || values.role === 'agency';

    const targetAgency =
        values.agencyId === null
            ? undefined
            : state.agencies.find((agency) => agency.id === values.agencyId);

    const adminOfTarget =
        targetAgency === undefined
            ? undefined
            : agencyAdmin(state, targetAgency.id);

    const adminTaken =
        values.role === 'admin' &&
        targetAgency !== undefined &&
        adminOfTarget !== undefined &&
        adminOfTarget.id !== account?.id;

    const adminTakenMessage =
        adminTaken && targetAgency !== undefined && adminOfTarget !== undefined
            ? `${targetAgency.agencyName} already has ${adminOfTarget.name} as its admin — replace it from that Agency's detail page.`
            : null;

    const agencyOptions = [
        { value: 'none', label: 'Choose an agency' },
        ...agencies.map((agency) => ({
            value: String(agency.id),
            label: agency.agencyName,
        })),
    ];

    const clearErrors = (...keys: (keyof FormErrors)[]) => {
        setErrors((current) => {
            const next = { ...current };

            for (const key of keys) {
                next[key] = null;
            }

            return next;
        });
    };

    const updateRole = (role: UserRole) => {
        clearErrors('role', 'agency');
        setValue('role', role);

        // §7.1: only staff roles are linked to an Agency.
        if (role === 'superadmin' || role === 'applicant') {
            setValue('agencyId', null);
        }
    };

    const updateAgency = (value: string) => {
        clearErrors('agency');
        setValue('agencyId', value === 'none' ? null : Number(value));
    };

    function save() {
        const nextErrors = validateAccountForm(state, values, account);

        if (nextErrors !== null) {
            setErrors(nextErrors);
            return;
        }

        const name = values.name.trim();
        const email = values.email.trim();
        const role = values.role;
        const agencyId =
            role === 'admin' || role === 'agency' ? values.agencyId : null;
        // A bare dial code ("+63") means the number was left blank.
        const phone = values.phone.includes(' ') ? values.phone.trim() : null;

        if (account === null) {
            const nextId = state.nextId;
            const stamp = new Date().toISOString();
            const actorId =
                state.accounts.find((entry) => entry.role === 'superadmin')
                    ?.id ?? null;

            commitSystemChange({
                action: 'create',
                subjectType: 'user',
                subjectId: nextId,
                subjectLabel: name,
                changes: [{ field: 'Account', from: null, to: email }],
                apply: (current) => ({
                    ...current,
                    nextId: current.nextId + 1,
                    accounts: [
                        ...current.accounts,
                        {
                            id: nextId,
                            name,
                            email,
                            emailVerifiedAt: null,
                            role,
                            agencyId,
                            createdByUserId: actorId,
                            suspendedAt: null,
                            lastActiveAt: null,
                            deletedAt: null,
                            createdAt: stamp,
                        },
                    ],
                }),
            });

            toast.success(`“${name}” added.`);
            onClose();
            return;
        }

        const changes: AuditChange[] = [];

        if (name !== account.name) {
            changes.push({ field: 'Name', from: account.name, to: name });
        }

        if (email !== account.email) {
            changes.push({ field: 'Email', from: account.email, to: email });
        }

        if (role !== account.role) {
            changes.push({
                field: 'Role',
                from: ROLE_LABELS[account.role],
                to: ROLE_LABELS[role],
            });
        }

        if (agencyId !== account.agencyId) {
            changes.push({
                field: 'Agency',
                from: agencyName(state, account.agencyId),
                to: agencyName(state, agencyId),
            });
        }

        if (phone !== (account.phone ?? null)) {
            changes.push({
                field: 'Mobile number',
                from: account.phone ?? null,
                to: phone,
            });
        }

        if (changes.length === 0) {
            onClose();
            return;
        }

        mutateAccount(account, {
            action: 'update',
            changes,
            patch: { name, email, role, agencyId, phone },
            undo: {
                name: account.name,
                email: account.email,
                role: account.role,
                agencyId: account.agencyId,
                phone: account.phone ?? null,
            },
            message: `“${name}” updated.`,
        });
        onClose();
    }

    return (
        <EntitySheet
            open
            onOpenChange={(open) => {
                if (!open) {
                    onClose();
                }
            }}
            title={account === null ? 'Add account' : 'Edit account'}
            icon={account === null ? UserPlus : Pencil}
            description={
                account === null
                    ? 'They get an email to set their password.'
                    : 'Name, role and contact. Saved changes apply right away.'
            }
            data-testid="sheet-account-form"
            footer={
                <SheetSaveActions
                    onCancel={onClose}
                    onSave={save}
                    saveLabel={
                        account === null ? 'Add account' : 'Save changes'
                    }
                    saveDisabled={account !== null && !isDirty}
                    data-testid="sheet-save-account"
                />
            }
        >
            <ModalSection title="Identity">
                <ModalField
                    label="Full name"
                    htmlFor="account-name"
                    error={errors.name ?? undefined}
                >
                    <Input
                        id="account-name"
                        value={values.name}
                        onChange={(event) => {
                            clearErrors('name');
                            setValue('name', event.target.value);
                        }}
                        placeholder="e.g. Maria Santos"
                        autoComplete="off"
                        aria-invalid={errors.name ? true : undefined}
                        className={modalInputClasses}
                        data-testid="input-name"
                    />
                </ModalField>
            </ModalSection>

            <ModalSection title="Access">
                <div
                    className={
                        account === null
                            ? 'grid gap-4 sm:grid-cols-2'
                            : 'flex flex-col gap-4'
                    }
                >
                    <ModalField
                        label="Role"
                        htmlFor="account-role"
                        error={errors.role ?? undefined}
                    >
                        <DataTableSelect<UserRole>
                            id="account-role"
                            value={values.role}
                            onValueChange={updateRole}
                            options={FORM_ROLE_OPTIONS}
                            ariaLabel="Role"
                            className={modalSelectClasses}
                            data-testid="select-role"
                        />
                    </ModalField>

                    {needsAgency ? (
                        <ModalField
                            label="Agency"
                            htmlFor="account-agency"
                            error={errors.agency ?? undefined}
                            hint={
                                adminTakenMessage && (
                                    <span data-testid="hint-agency-admin">
                                        {adminTakenMessage}
                                    </span>
                                )
                            }
                        >
                            <DataTableSelect<string>
                                id="account-agency"
                                value={
                                    values.agencyId === null
                                        ? 'none'
                                        : String(values.agencyId)
                                }
                                onValueChange={updateAgency}
                                options={agencyOptions}
                                ariaLabel="Agency"
                                className={modalSelectClasses}
                                data-testid="select-agency"
                            />
                        </ModalField>
                    ) : (
                        <LockedField
                            label="Agency"
                            value="No Agency"
                            reason={
                                values.role === 'superadmin'
                                    ? 'A superadmin belongs to no Agency.'
                                    : 'An applicant belongs to no Agency — only staff accounts are linked to one.'
                            }
                            data-testid="locked-agency"
                        />
                    )}
                </div>
            </ModalSection>

            <ModalSection title="Contact">
                <ModalField
                    label="Email"
                    htmlFor="account-email"
                    error={errors.email ?? undefined}
                    hint={
                        account === null
                            ? 'They get an email to set their password.'
                            : 'Changing it sends a new verification email.'
                    }
                >
                    <Input
                        id="account-email"
                        type="email"
                        value={values.email}
                        onChange={(event) => {
                            clearErrors('email');
                            setValue('email', event.target.value);
                        }}
                        placeholder="name@agency.com"
                        autoComplete="off"
                        aria-invalid={errors.email ? true : undefined}
                        className={modalInputClasses}
                        data-testid="input-email"
                    />
                </ModalField>

                {account !== null && (
                    <ModalField
                        label="Mobile number"
                        labelId="account-phone-label"
                        optional
                    >
                        <FlagPhoneField
                            value={values.phone}
                            onChange={(value) => setValue('phone', value)}
                            labelledBy="account-phone-label"
                            testIdPrefix="account-phone"
                        />
                    </ModalField>
                )}
            </ModalSection>
        </EntitySheet>
    );
}

type PendingAction = {
    kind: 'suspend' | 'reactivate' | 'archive' | 'restore';
    account: UserRecord;
};

type SheetState = { mode: 'create' } | { mode: 'edit' | 'view'; id: number };

export default function SystemAccounts() {
    const state = useSystemState();

    const [q, setQ] = useUrlState('q', '');
    const [role, setRole] = useUrlState<RoleFilter>('role', 'all');
    const [status, setStatus] = useUrlState<StatusFilter>('status', 'all');
    const [sort, setSort] = useUrlState<SortKey>('sort', 'name');
    const [page, setPage] = useUrlState('page', 1);
    const [pending, setPending] = useState<PendingAction | null>(null);
    const [sheet, setSheet] = useState<SheetState | null>(null);

    useResetPageOnChange([q, role, status, sort], setPage);

    const rows = useMemo(() => {
        const needle = q.trim().toLowerCase();

        const filtered = state.accounts.filter((account) => {
            const displayStatus = accountDisplayStatus(account);

            if (status === 'all') {
                if (displayStatus === 'archived') {
                    return false;
                }
            } else if (displayStatus !== status) {
                return false;
            }

            if (role !== 'all' && account.role !== role) {
                return false;
            }

            if (needle === '') {
                return true;
            }

            return [account.name, account.email].some((value) =>
                value.toLowerCase().includes(needle),
            );
        });

        return [...filtered].sort((a, b) => {
            if (sort === 'newest') {
                return b.createdAt.localeCompare(a.createdAt);
            }

            if (sort === 'active') {
                return (b.lastActiveAt ?? '').localeCompare(
                    a.lastActiveAt ?? '',
                );
            }

            return a.name.localeCompare(b.name);
        });
    }, [state, q, role, status, sort]);

    const stats = useMemo(() => {
        const live = state.accounts.filter(
            (account) => account.deletedAt === null,
        );
        const staff = live.filter(
            (account) =>
                (account.role === 'admin' || account.role === 'agency') &&
                account.agencyId !== null,
        );

        return {
            total: live.length,
            active: live.filter((account) => account.suspendedAt === null)
                .length,
            suspended: live.filter((account) => account.suspendedAt !== null)
                .length,
            agenciesRepresented: new Set(
                staff.map((account) => account.agencyId),
            ).size,
        };
    }, [state]);

    const totalPages = Math.max(1, Math.ceil(rows.length / PER_PAGE));
    const pageRows = rows.slice((page - 1) * PER_PAGE, page * PER_PAGE);

    const isFiltered = q.trim() !== '' || role !== 'all' || status !== 'all';

    const resetFilters = () => {
        setQ('');
        setRole('all');
        setStatus('all');
        setPage(1);
    };

    const sheetAccount =
        sheet !== null && sheet.mode !== 'create'
            ? (state.accounts.find((account) => account.id === sheet.id) ??
              null)
            : null;

    function confirmPending() {
        if (!pending) {
            return;
        }

        const { account, kind } = pending;
        const stamp = new Date().toISOString();

        if (kind === 'suspend') {
            mutateAccount(account, {
                action: 'suspend',
                changes: [{ field: 'Suspended', from: false, to: true }],
                patch: { suspendedAt: stamp },
                undo: { suspendedAt: account.suspendedAt },
                message: `“${account.name}” suspended.`,
            });
        } else if (kind === 'reactivate') {
            mutateAccount(account, {
                action: 'reactivate',
                changes: [{ field: 'Suspended', from: true, to: false }],
                patch: { suspendedAt: null },
                undo: { suspendedAt: account.suspendedAt },
                message: `“${account.name}” reactivated.`,
            });
        } else if (kind === 'archive') {
            mutateAccount(account, {
                action: 'archive',
                changes: [{ field: 'Archived', from: false, to: true }],
                patch: { deletedAt: stamp },
                undo: { deletedAt: account.deletedAt },
                message: `“${account.name}” archived.`,
            });
        } else {
            mutateAccount(account, {
                action: 'restore',
                changes: [{ field: 'Archived', from: true, to: false }],
                patch: { deletedAt: null },
                undo: { deletedAt: account.deletedAt },
                message: `“${account.name}” restored.`,
            });
        }

        setPending(null);
    }

    function dialogCopy(action: PendingAction) {
        const { account, kind } = action;
        const name = account.name;
        const posts = countJobPostsBy(state, account.id);
        const agency = agencyOf(state, account);
        const postsLine =
            posts > 0
                ? `${plural(posts, 'job post')} they created keep their status.`
                : 'This account posted no job posts.';

        const seatLines = (): string[] => {
            if (agency === undefined) {
                return [];
            }

            if (account.role !== 'agency' && account.role !== 'admin') {
                return [];
            }

            const used = agencySeatsUsed(state, agency.id);

            if (kind === 'suspend' || kind === 'archive') {
                return [
                    `${Math.max(0, used - 1)} of ${agency.agencyUserLimit} staff seats at ${agency.agencyName} will be in use.`,
                ];
            }

            if (account.suspendedAt !== null) {
                return [
                    `The account stays suspended, so its staff seat at ${agency.agencyName} is not counted.`,
                ];
            }

            return [
                `${used + 1} of ${agency.agencyUserLimit} staff seats at ${agency.agencyName} will be in use.`,
            ];
        };

        if (kind === 'suspend') {
            return {
                title: 'Suspend this account?',
                description: `${name} stays in the list, but cannot sign in.`,
                consequences: [
                    ...seatLines(),
                    postsLine,
                    'You can reactivate it at any time.',
                ],
                confirmLabel: 'Suspend',
                pause: true,
                destructive: false,
                testId: 'confirm-account-suspend',
            };
        }

        if (kind === 'reactivate') {
            return {
                title: 'Reactivate this account?',
                description: `${name} regains the ability to sign in.`,
                consequences: [...seatLines(), postsLine],
                confirmLabel: 'Reactivate',
                destructive: false,
                testId: 'confirm-account-reactivate',
            };
        }

        if (kind === 'archive') {
            return {
                title: 'Archive this account?',
                description: `${name} stops signing in and disappears from every list straight away.`,
                consequences: [
                    postsLine,
                    ...seatLines(),
                    'Restore it at any time from the Archived filter.',
                ],
                confirmLabel: 'Archive',
                destructive: true,
                testId: 'confirm-account-archive',
            };
        }

        return {
            title: 'Restore this account?',
            description: `${name} returns to every list straight away.`,
            consequences: [...seatLines(), postsLine],
            confirmLabel: 'Restore',
            destructive: false,
            testId: 'confirm-account-restore',
        };
    }

    function rowMenu(account: UserRecord) {
        const archived = account.deletedAt !== null;
        const soleAdmin = isSoleAdmin(state, account);

        const actions: SystemRowAction[] = [
            {
                label: 'View details',
                icon: Eye,
                testId: 'menu-view-account',
                onSelect: () => setSheet({ mode: 'view', id: account.id }),
            },
            {
                label: 'Edit account',
                icon: Pencil,
                testId: 'menu-edit-account',
                onSelect: () => setSheet({ mode: 'edit', id: account.id }),
            },
        ];

        if (archived) {
            actions.push({
                label: 'Restore account',
                icon: ArchiveRestore,
                testId: 'menu-restore-account',
                onSelect: () => setPending({ kind: 'restore', account }),
            });
        } else {
            if (account.suspendedAt !== null) {
                actions.push({
                    label: 'Reactivate account',
                    icon: Play,
                    testId: 'menu-reactivate-account',
                    onSelect: () => setPending({ kind: 'reactivate', account }),
                });
            } else if (!soleAdmin) {
                actions.push({
                    label: 'Suspend account',
                    icon: Pause,
                    testId: 'menu-suspend-account',
                    onSelect: () => setPending({ kind: 'suspend', account }),
                });
            }

            // An Agency's only admin is never suspended or archived (§2.2).
            if (!soleAdmin) {
                actions.push({
                    label: 'Archive account',
                    icon: Archive,
                    testId: 'menu-archive-account',
                    destructive: true,
                    hint: 'Archive stops it signing in and appearing in lists',
                    onSelect: () => setPending({ kind: 'archive', account }),
                });
            }
        }

        return <SystemRowMenu actions={actions} />;
    }

    const columns: Column<UserRecord>[] = [
        {
            key: 'person',
            header: 'Person',
            cell: (account) => (
                <div className="min-w-0">
                    <span className="block truncate font-medium text-[var(--navy)]">
                        {account.name}
                    </span>
                    <span className="block truncate text-xs text-[var(--slate)]">
                        {account.email}
                    </span>
                </div>
            ),
        },
        {
            key: 'role',
            header: 'Role',
            width: '140px',
            cell: (account) => (
                <span className="text-sm font-medium text-[var(--navy)]">
                    {ROLE_LABELS[account.role]}
                </span>
            ),
        },
        {
            key: 'agency',
            header: 'Agency',
            width: '180px',
            cell: (account) => {
                const agency = agencyOf(state, account);

                return agency === undefined ? (
                    <span className="text-sm text-[var(--slate)]">—</span>
                ) : (
                    <span className="block truncate text-sm text-[var(--navy)]">
                        {agency.agencyName}
                    </span>
                );
            },
        },
        {
            key: 'seat',
            header: 'Staff seat',
            width: '170px',
            cell: (account) => {
                const agency = agencyOf(state, account);

                if (
                    (account.role === 'agency' || account.role === 'admin') &&
                    agency !== undefined
                ) {
                    return (
                        <SeatMeter
                            used={agencySeatsUsed(state, agency.id)}
                            limit={agency.agencyUserLimit}
                            data-testid={`seat-meter-${account.id}`}
                        />
                    );
                }

                return <span className="text-sm text-[var(--slate)]">—</span>;
            },
        },
        {
            key: 'status',
            header: 'Status',
            width: '120px',
            cell: (account) => {
                const displayStatus = accountDisplayStatus(account);

                return (
                    <StatusPill
                        tone={STATUS_TONE[displayStatus]}
                        dot
                        data-testid={`status-account-${account.id}`}
                    >
                        {ACCOUNT_STATUS_LABELS[displayStatus]}
                    </StatusPill>
                );
            },
        },
        {
            key: 'last-active',
            header: 'Last active',
            width: '150px',
            cell: (account) =>
                account.lastActiveAt === null ? (
                    <span className="text-sm text-[var(--slate)]">Never</span>
                ) : (
                    <span className="text-sm text-[var(--navy)]">
                        {lastActiveFormat.format(
                            new Date(account.lastActiveAt),
                        )}
                    </span>
                ),
        },
    ];

    const copy = pending ? dialogCopy(pending) : null;

    return (
        <>
            <Head title="Accounts" />

            <DashboardPage>
                <PageHeader
                    title="Accounts"
                    subtitle="Every person who can sign in to the platform, and the Agency each staff account belongs to."
                    action={{
                        label: 'Add account',
                        onClick: () => setSheet({ mode: 'create' }),
                        testId: 'button-account-add',
                    }}
                    data-testid="header-accounts"
                />

                <KpiGrid>
                    <KpiCard
                        label="Total accounts"
                        value={stats.total}
                        caption="Active and suspended"
                        icon={Users}
                        tone="blue"
                        data-testid="kpi-accounts"
                    />
                    <KpiCard
                        label="Active"
                        value={stats.active}
                        caption="Can sign in"
                        icon={ShieldCheck}
                        tone="emerald"
                        data-testid="kpi-accounts-active"
                    />
                    <KpiCard
                        label="Suspended"
                        value={stats.suspended}
                        caption="Cannot sign in"
                        icon={ShieldAlert}
                        tone="amber"
                        data-testid="kpi-accounts-suspended"
                    />
                    <KpiCard
                        label="Agencies represented"
                        value={stats.agenciesRepresented}
                        caption="With at least one live staff account"
                        icon={Building2}
                        tone="teal"
                        data-testid="kpi-accounts-agencies"
                    />
                </KpiGrid>

                {isFiltered && (
                    <div className="flex flex-wrap items-center gap-2">
                        {q.trim() !== '' && (
                            <FilterChip
                                label="Search"
                                value={q.trim()}
                                onRemove={() => setQ('')}
                                testId="chip-search"
                            />
                        )}
                        {role !== 'all' && (
                            <FilterChip
                                label="Role"
                                value={ROLE_LABELS[role]}
                                onRemove={() => setRole('all')}
                                testId="chip-role"
                            />
                        )}
                        {status !== 'all' && (
                            <FilterChip
                                label="Status"
                                value={ACCOUNT_STATUS_LABELS[status]}
                                onRemove={() => setStatus('all')}
                                testId="chip-status"
                            />
                        )}
                        <Button
                            variant="link"
                            size="sm"
                            onClick={resetFilters}
                            data-testid="button-clear-filters"
                        >
                            Clear all
                        </Button>
                    </div>
                )}

                <DataTable<UserRecord>
                    columns={columns}
                    data={pageRows}
                    getRowId={(account) => String(account.id)}
                    getRowTestId={(account) => `row-account-${account.id}`}
                    getRowAccent={(account) =>
                        ACCENT[accountDisplayStatus(account)]
                    }
                    renderRowActions={rowMenu}
                    toolbar={
                        <DataTableToolbar data-testid="accounts-table-toolbar">
                            <DataTableField
                                label="Search"
                                htmlFor="filter-account-search"
                                className="flex-[2_1_300px]"
                            >
                                <DataTableSearch
                                    id="filter-account-search"
                                    value={q}
                                    onChange={setQ}
                                    placeholder="Search by name or email…"
                                    className="w-full"
                                    data-testid="input-search-accounts"
                                />
                            </DataTableField>
                            <DataTableField
                                label="Role"
                                htmlFor="filter-account-role"
                            >
                                <DataTableSelect<RoleFilter>
                                    id="filter-account-role"
                                    value={role}
                                    onValueChange={setRole}
                                    options={ROLE_FILTER_OPTIONS}
                                    ariaLabel="Filter by role"
                                    data-testid="select-account-role"
                                />
                            </DataTableField>
                            <DataTableField
                                label="Status"
                                htmlFor="filter-account-status"
                            >
                                <DataTableSelect<StatusFilter>
                                    id="filter-account-status"
                                    value={status}
                                    onValueChange={setStatus}
                                    options={STATUS_OPTIONS}
                                    ariaLabel="Filter by status"
                                    data-testid="select-account-status"
                                />
                            </DataTableField>
                            <DataTableField
                                label="Sort by"
                                htmlFor="filter-account-sort"
                            >
                                <DataTableSelect<SortKey>
                                    id="filter-account-sort"
                                    value={sort}
                                    onValueChange={setSort}
                                    options={SORT_OPTIONS}
                                    ariaLabel="Sort accounts"
                                    data-testid="select-account-sort"
                                />
                            </DataTableField>
                            <DataTableRefreshButton
                                onClick={resetFilters}
                                data-testid="button-refresh-accounts"
                            />
                        </DataTableToolbar>
                    }
                    pagination={{
                        page,
                        totalPages,
                        onPageChange: setPage,
                        alwaysShow: true,
                        label: 'Accounts pagination',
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
                                    ? 'Try a different name, role or status.'
                                    : 'Add the first account so your team can sign in.'
                            }
                            onReset={isFiltered ? resetFilters : undefined}
                        />
                    }
                    data-testid="table-accounts"
                />
            </DashboardPage>

            {sheet?.mode === 'create' && (
                <AccountFormSheet
                    key="create-account"
                    account={null}
                    state={state}
                    onClose={() => setSheet(null)}
                />
            )}

            {sheet?.mode === 'edit' && sheetAccount !== null && (
                <AccountFormSheet
                    key={`edit-account-${sheetAccount.id}`}
                    account={sheetAccount}
                    state={state}
                    onClose={() => setSheet(null)}
                />
            )}

            {sheet?.mode === 'view' && sheetAccount !== null && (
                <AccountDetailSheet
                    key={`view-account-${sheetAccount.id}`}
                    account={sheetAccount}
                    state={state}
                    onClose={() => setSheet(null)}
                    onEdit={() =>
                        setSheet({ mode: 'edit', id: sheetAccount.id })
                    }
                    onArchive={() => {
                        setSheet(null);
                        setPending({ kind: 'archive', account: sheetAccount });
                    }}
                />
            )}

            {copy && (
                <ConfirmDialog
                    open
                    onOpenChange={(open) => {
                        if (!open) {
                            setPending(null);
                        }
                    }}
                    title={copy.title}
                    description={copy.description}
                    consequences={copy.consequences}
                    confirmLabel={copy.confirmLabel}
                    destructive={copy.destructive}
                    pause={copy.pause}
                    data-testid={copy.testId}
                    onConfirm={confirmPending}
                />
            )}
        </>
    );
}

SystemAccounts.layout = {
    breadcrumbs: [
        {
            title: 'Accounts',
            href: system.accounts(),
        },
    ],
};
