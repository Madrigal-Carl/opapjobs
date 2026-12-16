import { Link } from '@inertiajs/react';
import type { Column } from '@/components/dashboard/data-table';
import { show as agencyShow } from '@/routes/dashboard/system/agencies';

/** The Agency column the superadmin console adds to the staff tables. */
export const agencyColumn: Column<{
    id: number;
    agency?: { id: number; name: string } | null;
}> = {
    key: 'agency',
    header: 'Agency',
    cell: ({ id, agency }) =>
        agency ? (
            <Link
                href={agencyShow({ agency: agency.id })}
                title={agency.name}
                data-testid={`link-agency-${id}`}
                className="line-clamp-3 max-w-[14rem] font-medium text-[var(--navy)] transition-colors hover:text-[var(--teal-ink)] focus-visible:ring-2 focus-visible:ring-[var(--teal)]/40 focus-visible:outline-none"
            >
                {agency.name}
            </Link>
        ) : (
            <span className="text-[var(--slate)]">—</span>
        ),
};
