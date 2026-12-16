import {
    applicationColumns,
    ApplicationsList,
    type ApplicationsListProps,
} from '@/components/dashboard/applications-list';
import type { Column } from '@/components/dashboard/data-table';
import { agencyColumn } from '@/components/system/agency-column';
import * as system from '@/routes/dashboard/system';
import type { SystemApplicationRow } from '@/types/dashboard-application';

/** The Agency page's columns with Agency after "Applied for", re-spaced to fit. */
const WIDTHS = ['17%', '22%', '17%', '13%', '13%', '12%'];
const columns: Column<SystemApplicationRow>[] = [
    ...applicationColumns.slice(0, 2),
    agencyColumn,
    ...applicationColumns.slice(2),
].map((column, index) => ({ ...column, width: WIDTHS[index] }));

export default function SystemApplications(
    props: ApplicationsListProps<SystemApplicationRow>,
) {
    return (
        <ApplicationsList
            {...props}
            url={system.applications().url}
            columns={columns}
            searchPlaceholder="Search applicant, job title, job order no. or Agency…"
            emptyMessage="Applications will appear here once applicants apply to a job post."
        />
    );
}

SystemApplications.layout = {
    breadcrumbs: [
        {
            title: 'Applications',
            href: system.applications(),
        },
    ],
};
