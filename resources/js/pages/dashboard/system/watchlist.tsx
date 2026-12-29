import { Head, Link } from '@inertiajs/react';
import { CircleCheck, Eye } from 'lucide-react';
import type { StatusPillTone } from '@/components/dashboard/badges';
import { StatusPill } from '@/components/dashboard/badges';
import type { Column } from '@/components/dashboard/data-table';
import { DataTable } from '@/components/dashboard/data-table';
import { DashboardEmptyState } from '@/components/dashboard/empty-state';
import { DashboardPage } from '@/components/dashboard/page';
import { PageHeader } from '@/components/dashboard/page-header';
import { rowIconButtonClasses } from '@/components/dashboard/row-icon-button';
import * as system from '@/routes/dashboard/system';
import { show } from '@/routes/dashboard/system/agencies';

type WatchedAgency = {
    id: number;
    name: string;
    reasons: { kind: 'licence' | 'reports' | 'rating'; text: string }[];
};

const TONE: Record<WatchedAgency['reasons'][number]['kind'], StatusPillTone> = {
    licence: 'warning',
    reports: 'danger',
    rating: 'neutral',
};

const columns: Column<WatchedAgency>[] = [
    {
        key: 'agency',
        header: 'Agency and reasons',
        // One column, so phones show the reasons without scrolling sideways.
        cell: ({ name, reasons }) => (
            <span className="flex flex-col gap-2 py-1">
                <span className="text-[15px] font-bold break-words text-[var(--navy)]">
                    {name}
                </span>
                <span className="flex flex-wrap gap-2">
                    {reasons.map(({ kind, text }) => (
                        <StatusPill
                            key={kind}
                            tone={TONE[kind]}
                            className="text-[13px]"
                        >
                            {text}
                        </StatusPill>
                    ))}
                </span>
            </span>
        ),
    },
];

/** Agencies with a licence ending, open job reports or a low rating. */
export default function AgencyWatchlist({
    agencies,
}: {
    agencies: WatchedAgency[];
}) {
    return (
        <>
            <Head title="Agency watchlist" />

            <DashboardPage>
                <PageHeader
                    title="Agency watchlist"
                    subtitle="Licences that expired or end within 30 days, open job reports, and ratings below 3 from 3 or more people. Suspended agencies are left out."
                    data-testid="header-watchlist"
                />
                <DataTable<WatchedAgency>
                    columns={columns}
                    data={agencies}
                    getRowId={(agency) => String(agency.id)}
                    getRowTestId={(agency) => `row-watched-${agency.id}`}
                    getRowAccent={(agency) =>
                        agency.reasons.some(({ kind }) => kind === 'reports')
                            ? 'red'
                            : 'amber'
                    }
                    renderRowActions={(agency) => (
                        <Link
                            href={show(agency.id)}
                            aria-label={`View ${agency.name}`}
                            title="View agency"
                            className={rowIconButtonClasses}
                        >
                            <Eye className="size-5" aria-hidden="true" />
                        </Link>
                    )}
                    emptyState={
                        <DashboardEmptyState
                            icon={CircleCheck}
                            title="Nothing to check"
                            message="Agencies that need a look appear here."
                        />
                    }
                    data-testid="table-watchlist"
                />
            </DashboardPage>
        </>
    );
}

AgencyWatchlist.layout = {
    breadcrumbs: [{ title: 'Agency watchlist', href: system.watchlist() }],
};
