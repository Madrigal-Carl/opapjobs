import {
    ApplicationsList,
    type ApplicationsListProps,
} from '@/components/dashboard/applications-list';
import { applications as applicationsRoute } from '@/routes/dashboard';
import type { DashboardApplicationRow } from '@/types/dashboard-application';

export default function DashboardApplications(
    props: ApplicationsListProps<DashboardApplicationRow>,
) {
    return (
        <ApplicationsList {...props} url={applicationsRoute().url} canExport />
    );
}

DashboardApplications.layout = {
    breadcrumbs: [
        {
            title: 'Applications',
            href: applicationsRoute(),
        },
    ],
};
