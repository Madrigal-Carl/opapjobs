import { Head, router, useForm } from '@inertiajs/react';
import { UserCheck, UserPlus, UserX } from 'lucide-react';
import type { FormEvent } from 'react';
import { useState } from 'react';
import { toast } from 'sonner';
import type { StatusPillTone } from '@/components/dashboard/badges';
import { StatusPill } from '@/components/dashboard/badges';
import type { Column } from '@/components/dashboard/data-table';
import { DataTable } from '@/components/dashboard/data-table';
import { DashboardPage } from '@/components/dashboard/page';
import { PageHeader } from '@/components/dashboard/page-header';
import {
    Modal,
    ModalAction,
    ModalCancel,
    ModalField,
    modalInputClasses,
} from '@/components/modal';
import { ConfirmDialog } from '@/components/system/confirm-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import * as system from '@/routes/dashboard/system';
import { status, store } from '@/routes/dashboard/system/superadmins';
import type { SuperadminRow } from '@/types/system-superadmin';

const STATUS: Record<
    SuperadminRow['status'],
    { label: string; tone: StatusPillTone }
> = {
    active: { label: 'Active', tone: 'success' },
    invited: { label: 'Invited', tone: 'warning' },
    suspended: { label: 'Suspended', tone: 'danger' },
};

const manilaTime = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Manila',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
});

function AddSuperadminDialog({ onClose }: { onClose: () => void }) {
    const form = useForm({ name: '', email: '' });

    function submit(event: FormEvent) {
        event.preventDefault();
        form.post(store().url, { preserveScroll: true, onSuccess: onClose });
    }

    return (
        <Modal
            open
            onOpenChange={(open) => !open && onClose()}
            tone="teal"
            icon={UserPlus}
            title="Add superadmin"
            description="They can see and change everything on the site."
            width={560}
            locked={form.processing}
            data-testid="dialog-add-superadmin"
            footer={
                <>
                    <ModalCancel onClick={onClose} disabled={form.processing} />
                    <ModalAction
                        type="submit"
                        form="form-superadmin"
                        busy={form.processing}
                        data-testid="button-save-superadmin"
                    >
                        Add superadmin
                    </ModalAction>
                </>
            }
        >
            <form
                id="form-superadmin"
                onSubmit={submit}
                noValidate
                className="flex flex-col gap-5"
            >
                <ModalField
                    label="Full name"
                    htmlFor="superadmin-name"
                    error={form.errors.name}
                >
                    <Input
                        id="superadmin-name"
                        autoComplete="off"
                        value={form.data.name}
                        onChange={(event) =>
                            form.setData('name', event.target.value)
                        }
                        aria-invalid={Boolean(form.errors.name)}
                        className={modalInputClasses}
                        data-testid="input-superadmin-name"
                    />
                </ModalField>
                <ModalField
                    label="Email"
                    htmlFor="superadmin-email"
                    hint="We email a link to choose a password. Two-factor sign-in is required."
                    error={form.errors.email}
                >
                    <Input
                        id="superadmin-email"
                        type="email"
                        autoComplete="off"
                        value={form.data.email}
                        onChange={(event) =>
                            form.setData('email', event.target.value)
                        }
                        aria-invalid={Boolean(form.errors.email)}
                        className={modalInputClasses}
                        data-testid="input-superadmin-email"
                    />
                </ModalField>
            </form>
        </Modal>
    );
}

const columns: Column<SuperadminRow>[] = [
    {
        key: 'name',
        header: 'Name',
        width: '26%',
        cell: (row) => (
            <span className="text-[15px] font-bold break-words text-[var(--navy)]">
                {row.name}
                {row.is_self && ' (you)'}
            </span>
        ),
    },
    {
        key: 'email',
        header: 'Email',
        width: '28%',
        cell: (row) => (
            <span className="text-[15px] break-all">{row.email}</span>
        ),
    },
    {
        key: 'last_login',
        header: 'Last sign-in',
        width: '18%',
        cell: (row) => (
            <span className="text-[15px]">
                {row.last_login_at
                    ? manilaTime.format(new Date(row.last_login_at))
                    : 'Never'}
            </span>
        ),
    },
    {
        key: 'two_factor',
        header: 'Two-factor',
        width: '10%',
        cell: (row) => (
            <span className="text-[15px]">
                {row.two_factor_enabled ? 'On' : 'Off'}
            </span>
        ),
    },
    {
        key: 'status',
        header: 'Status',
        width: '12%',
        cell: (row) => (
            <StatusPill
                tone={STATUS[row.status].tone}
                dot
                className="text-[13px]"
            >
                {STATUS[row.status].label}
            </StatusPill>
        ),
    },
];

/** OPAP's own accounts: add one, or stop one from signing in. */
export default function SystemSuperadmins({
    superadmins,
}: {
    superadmins: SuperadminRow[];
}) {
    const [adding, setAdding] = useState(false);
    const [changing, setChanging] = useState<SuperadminRow | null>(null);
    const [saving, setSaving] = useState(false);
    const restoring = changing?.status === 'suspended';

    const changeStatus = (row: SuperadminRow) =>
        router.patch(
            status(row.id).url,
            { status: restoring ? 'active' : 'suspended' },
            {
                preserveScroll: true,
                onStart: () => setSaving(true),
                onSuccess: () => setChanging(null),
                onFinish: () => setSaving(false),
                onError: (errors) => {
                    if (errors.status) {
                        toast.error(errors.status);
                    }
                },
            },
        );

    return (
        <>
            <Head title="Superadmins" />

            <DashboardPage>
                <PageHeader
                    title="Superadmins"
                    subtitle="OPAP staff who run the whole site."
                    data-testid="header-superadmins"
                    actions={
                        <Button
                            type="button"
                            variant="primary"
                            size="lg"
                            onClick={() => setAdding(true)}
                            data-testid="button-add-superadmin"
                        >
                            <UserPlus aria-hidden="true" />
                            Add superadmin
                        </Button>
                    }
                />
                <DataTable<SuperadminRow>
                    columns={columns}
                    data={superadmins}
                    getRowId={(row) => String(row.id)}
                    getRowTestId={(row) => `row-superadmin-${row.id}`}
                    getRowAccent={(row) =>
                        row.status === 'suspended' ? 'red' : 'teal'
                    }
                    renderRowActions={(row) =>
                        row.is_self ? null : (
                            <Button
                                type="button"
                                variant="secondary"
                                size="md"
                                onClick={() => setChanging(row)}
                                aria-label={`${row.status === 'suspended' ? 'Restore' : 'Suspend'} ${row.name}`}
                                data-testid={`button-status-superadmin-${row.id}`}
                            >
                                {row.status === 'suspended' ? (
                                    <UserCheck aria-hidden="true" />
                                ) : (
                                    <UserX aria-hidden="true" />
                                )}
                                {row.status === 'suspended'
                                    ? 'Restore'
                                    : 'Suspend'}
                            </Button>
                        )
                    }
                    data-testid="table-superadmins"
                />
            </DashboardPage>

            {adding && <AddSuperadminDialog onClose={() => setAdding(false)} />}

            {changing && (
                <ConfirmDialog
                    open
                    onOpenChange={(open) => !open && setChanging(null)}
                    title={`${restoring ? 'Restore' : 'Suspend'} ${changing.name}?`}
                    description={changing.email}
                    consequences={
                        restoring
                            ? ['They can sign in and run the site again.']
                            : [
                                  'They are signed out and can’t sign in.',
                                  'What they did stays in the audit log.',
                                  'You can restore them at any time.',
                              ]
                    }
                    confirmLabel={restoring ? 'Restore' : 'Suspend'}
                    pause={!restoring}
                    busy={saving}
                    onConfirm={() => changeStatus(changing)}
                    data-testid="dialog-superadmin-status"
                />
            )}
        </>
    );
}

SystemSuperadmins.layout = {
    breadcrumbs: [{ title: 'Superadmins', href: system.superadmins() }],
};
