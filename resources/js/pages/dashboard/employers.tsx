import { Head, router, useForm } from '@inertiajs/react';
import { Archive, Factory, Pencil, Plus, SearchX } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import {
    DataTable,
    DataTableField,
    DataTableSearch,
    DataTableToolbar,
    type Column,
} from '@/components/dashboard/data-table';
import { DashboardEmptyState } from '@/components/dashboard/empty-state';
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
import { SystemRowMenu } from '@/components/system/system-row-menu';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { employers as employersRoute } from '@/routes/dashboard';
import { archive, store, update } from '@/routes/dashboard/employers';

type EmployerRow = {
    id: number;
    name: string;
    location: string;
    license_number: string;
    open_jobs: number;
};

const columns: Column<EmployerRow>[] = [
    {
        key: 'name',
        header: 'Employer',
        width: '32%',
        cell: ({ name }) => (
            <span className="font-bold text-[#102A43]">{name}</span>
        ),
    },
    {
        key: 'location',
        header: 'Location',
        width: '28%',
        cell: ({ location }) => location,
    },
    {
        key: 'license',
        header: 'Licence no.',
        width: '22%',
        cell: ({ license_number }) => license_number,
    },
    {
        key: 'jobs',
        header: 'Open jobs',
        width: '12%',
        cell: ({ open_jobs }) => open_jobs,
    },
];

/** The foreign employers an agency names on its job posts. */
export default function Employers({ employers }: { employers: EmployerRow[] }) {
    const [search, setSearch] = useState('');
    const [editing, setEditing] = useState<EmployerRow | 'new' | null>(null);
    const [archiving, setArchiving] = useState<EmployerRow | null>(null);
    const [busy, setBusy] = useState(false);

    const query = search.trim().toLowerCase();
    const rows = employers.filter(({ name, location, license_number }) =>
        `${name} ${location} ${license_number}`.toLowerCase().includes(query),
    );

    return (
        <>
            <Head title="Employers" />
            <DashboardPage>
                <PageHeader
                    title="Employers"
                    subtitle="The companies you hire for. Pick one when you post a job."
                    actions={
                        <Button
                            type="button"
                            size="md"
                            onClick={() => setEditing('new')}
                            data-testid="button-add-employer"
                        >
                            <Plus className="size-4" aria-hidden="true" /> Add
                            employer
                        </Button>
                    }
                />
                <DataTable
                    columns={columns}
                    data={rows}
                    tableClassName="min-w-[760px]"
                    getRowId={(row) => String(row.id)}
                    getRowTestId={(row) => `row-employer-${row.id}`}
                    renderRowActions={(row) => (
                        <SystemRowMenu
                            label={`Actions for ${row.name}`}
                            testId={`button-employer-actions-${row.id}`}
                            actions={[
                                {
                                    label: 'Edit',
                                    icon: Pencil,
                                    testId: `button-edit-employer-${row.id}`,
                                    onSelect: () => setEditing(row),
                                },
                                {
                                    label: 'Archive',
                                    icon: Archive,
                                    testId: `button-archive-employer-${row.id}`,
                                    destructive: true,
                                    onSelect: () => setArchiving(row),
                                },
                            ]}
                        />
                    )}
                    toolbar={
                        <DataTableToolbar>
                            <DataTableField
                                label="Search"
                                htmlFor="employer-search"
                                className="flex-1"
                            >
                                <DataTableSearch
                                    id="employer-search"
                                    value={search}
                                    onChange={setSearch}
                                    placeholder="Search name, location or licence"
                                    data-testid="input-employer-search"
                                />
                            </DataTableField>
                        </DataTableToolbar>
                    }
                    emptyState={
                        <DashboardEmptyState
                            icon={query ? SearchX : Factory}
                            title={
                                query
                                    ? 'No employers match your search'
                                    : 'No employers yet'
                            }
                            message={
                                query
                                    ? 'Try another name or location.'
                                    : 'Add the companies you hire for.'
                            }
                            onReset={query ? () => setSearch('') : undefined}
                        />
                    }
                    data-testid="table-employers"
                />
            </DashboardPage>

            {editing && (
                <EmployerDialog
                    employer={editing === 'new' ? null : editing}
                    onClose={() => setEditing(null)}
                />
            )}
            {archiving && (
                <ConfirmDialog
                    open
                    onOpenChange={(open) => !open && setArchiving(null)}
                    title={`Archive ${archiving.name}?`}
                    description={archiving.location}
                    consequences={[
                        'You can’t pick it for new job posts.',
                        archiving.open_jobs > 0
                            ? `Its ${archiving.open_jobs} open job ${archiving.open_jobs === 1 ? 'post stays' : 'posts stay'} open. To edit one, choose another employer or clear it.`
                            : 'Old job posts keep its name.',
                    ]}
                    confirmLabel="Archive"
                    destructive
                    busy={busy}
                    onConfirm={() =>
                        router.patch(
                            archive(archiving.id).url,
                            {},
                            {
                                preserveScroll: true,
                                onStart: () => setBusy(true),
                                onSuccess: () => setArchiving(null),
                                onFinish: () => setBusy(false),
                            },
                        )
                    }
                    data-testid="dialog-archive-employer"
                />
            )}
        </>
    );
}

/** Mounted fresh each time it opens, so it always starts from the saved values. */
function EmployerDialog({
    employer,
    onClose,
}: {
    employer: EmployerRow | null;
    onClose: () => void;
}) {
    const form = useForm({
        employer_name: employer?.name ?? '',
        employer_location: employer?.location ?? '',
        employer_license_number: employer?.license_number ?? '',
    });

    const submit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        form.submit(employer ? update(employer.id) : store(), {
            preserveScroll: true,
            onSuccess: onClose,
        });
    };

    const fields = [
        ['employer_name', 'Employer name', 'e.g. Gulf Marine Services'],
        ['employer_location', 'Location', 'e.g. Dubai, UAE'],
        ['employer_license_number', 'Licence number', 'e.g. EMP-12345'],
    ] as const;

    return (
        <Modal
            open
            onOpenChange={(open) => !open && onClose()}
            tone="teal"
            icon={Factory}
            title={employer ? 'Edit employer' : 'Add employer'}
            description={
                employer
                    ? 'Changes show on every job post that names it.'
                    : undefined
            }
            locked={form.processing}
            data-testid="dialog-employer"
            footer={
                <>
                    <ModalCancel onClick={onClose} disabled={form.processing} />
                    <ModalAction
                        type="submit"
                        form="form-employer"
                        busy={form.processing}
                        data-testid="button-save-employer"
                    >
                        {employer ? 'Save changes' : 'Add employer'}
                    </ModalAction>
                </>
            }
        >
            <form
                id="form-employer"
                className="flex flex-col gap-5"
                onSubmit={submit}
                noValidate
            >
                {fields.map(([name, label, placeholder]) => (
                    <ModalField
                        key={name}
                        label={label}
                        htmlFor={name}
                        error={form.errors[name]}
                    >
                        <Input
                            id={name}
                            className={modalInputClasses}
                            value={form.data[name]}
                            maxLength={255}
                            placeholder={placeholder}
                            aria-invalid={Boolean(form.errors[name])}
                            onChange={(event) =>
                                form.setData(name, event.target.value)
                            }
                            data-testid={`input-${name}`}
                        />
                    </ModalField>
                ))}
            </form>
        </Modal>
    );
}

Employers.layout = {
    breadcrumbs: [{ title: 'Employers', href: employersRoute() }],
};
