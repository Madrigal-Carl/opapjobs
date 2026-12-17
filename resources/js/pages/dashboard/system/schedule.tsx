import type { Column } from '@/components/dashboard/data-table';
import {
    interviewColumns,
    InterviewsList,
    type InterviewsListProps,
} from '@/components/dashboard/interviews-list';
import { agencyColumn } from '@/components/system/agency-column';
import * as system from '@/routes/dashboard/system';
import type { SystemInterviewRow } from '@/types/dashboard-interview';

/** The Agency page's columns with Agency after "Job", re-spaced to fit. */
const WIDTHS = ['14%', '20%', '15%', '18%', '18%', '10%'];
const columns: Column<SystemInterviewRow>[] = [
    ...interviewColumns.slice(0, 2),
    agencyColumn,
    ...interviewColumns.slice(2),
].map((column, index) => ({ ...column, width: WIDTHS[index] }));

export default function SystemSchedule(
    props: InterviewsListProps<SystemInterviewRow>,
) {
    return (
        <InterviewsList
            {...props}
            url={system.schedule().url}
            columns={columns}
            subtitle="Every interview across all agencies, with how each one went."
            searchPlaceholder="Search applicant, job title, job order no. or Agency…"
        />
    );
}

SystemSchedule.layout = {
    breadcrumbs: [
        {
            title: 'Schedule',
            href: system.schedule(),
        },
    ],
};
