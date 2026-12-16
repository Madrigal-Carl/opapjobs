import type { Column } from '@/components/dashboard/data-table';
import {
    jobPostColumns,
    JobPostsList,
    type JobPostsListProps,
} from '@/components/dashboard/job-posts-list';
import { agencyColumn } from '@/components/system/agency-column';
import {
    SystemJobPostMenu,
    useSystemJobPostStatus,
} from '@/components/system/system-job-post-actions';
import * as system from '@/routes/dashboard/system';
import { create, show } from '@/routes/dashboard/system/job-posts';
import type { SystemJobPostRow } from '@/types/system-job-post';

/** The Agency page's columns with Agency after "Position", without salary and endorsed / vacancies. */
const WIDTHS = ['30%', '20%', '14%', '11%', '10%', '9%'];
const [position, ...otherColumns] = jobPostColumns((id) => show(id).url).filter(
    ({ key }) => key !== 'salary' && key !== 'applicants',
);
const columns: Column<SystemJobPostRow>[] = [
    position,
    agencyColumn,
    ...otherColumns,
].map((column, index) => ({ ...column, width: WIDTHS[index] }));

function RowActions({ post }: { post: SystemJobPostRow }) {
    const { request, dialog } = useSystemJobPostStatus(
        post,
        post.applicants_count,
    );

    return (
        <>
            <SystemJobPostMenu post={post} request={request} />
            {dialog}
        </>
    );
}

export default function SystemJobPosts(
    props: JobPostsListProps<SystemJobPostRow>,
) {
    return (
        <JobPostsList
            {...props}
            url={system.jobPosts().url}
            createUrl={create().url}
            applicationsUrl={(q) => system.applications({ query: { q } }).url}
            columns={columns}
            rowActions={(post) => <RowActions post={post} />}
            searchPlaceholder="Search title, job order no. or agency…"
        />
    );
}

SystemJobPosts.layout = {
    breadcrumbs: [{ title: 'Jobs', href: system.jobPosts() }],
};
