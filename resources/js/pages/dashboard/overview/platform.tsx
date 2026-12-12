import { Head } from '@inertiajs/react';
import { HiringOverview } from '@/components/dashboard/hiring-overview';
import { overview as overviewRoute } from '@/routes/dashboard';
import type { HiringOverviewData } from '@/types/overview';

/** Agency staff and admins share one overview; admins also get team and rating. */
export default function DashboardOverview({
    overview,
}: {
    overview: HiringOverviewData;
}) {
    return (
        <>
            <Head title="Overview" />
            <HiringOverview data={overview} />
        </>
    );
}

DashboardOverview.layout = {
    breadcrumbs: [{ title: 'Overview', href: overviewRoute() }],
};
