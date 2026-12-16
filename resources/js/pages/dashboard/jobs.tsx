import { JobPostActionsMenu } from '@/components/dashboard/job-post-actions';
import {
    jobPostColumns,
    JobPostsList,
    type JobPostsListProps,
} from '@/components/dashboard/job-posts-list';
import { applications, jobs } from '@/routes/dashboard';
import { create as jobsCreate, show as jobShow } from '@/routes/dashboard/jobs';
import type { JobPostRow } from '@/types/job-post';

const columns = jobPostColumns((id) => jobShow(id).url);

export default function DashboardJobs(props: JobPostsListProps<JobPostRow>) {
    return (
        <JobPostsList
            {...props}
            url={jobs().url}
            createUrl={jobsCreate().url}
            applicationsUrl={(q) => applications({ query: { q } }).url}
            columns={columns}
            rowActions={(post) => <JobPostActionsMenu post={post} />}
        />
    );
}

DashboardJobs.layout = {
    breadcrumbs: [{ title: 'Jobs', href: jobs() }],
};
