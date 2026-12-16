import { setLayoutProps } from '@inertiajs/react';
import {
    headerMenuClasses,
    JobPostDetail,
    shortJobTitle,
    type JobPostDetailProps,
} from '@/components/dashboard/job-post-detail';
import {
    SystemJobPostMenu,
    useSystemJobPostStatus,
} from '@/components/system/system-job-post-actions';
import * as system from '@/routes/dashboard/system';
import { show as agencyShow } from '@/routes/dashboard/system/agencies';
import { edit, show } from '@/routes/dashboard/system/job-posts';

export default function SystemJobPostShow(props: JobPostDetailProps) {
    const { jobPost, applicants } = props;
    const { request, dialog } = useSystemJobPostStatus(
        jobPost,
        applicants.length,
    );

    setLayoutProps({
        breadcrumbs: [
            { title: 'Jobs', href: system.jobPosts() },
            {
                title: shortJobTitle(jobPost.job_title),
                href: show(jobPost.id),
            },
        ],
    });

    return (
        <>
            <JobPostDetail
                {...props}
                editUrl={edit(jobPost.id).url}
                applicationsUrl={(q) =>
                    system.applications({ query: { q } }).url
                }
                agencyUrl={(id) => agencyShow(id).url}
                canRestore
                menu={
                    <SystemJobPostMenu
                        showView={false}
                        post={jobPost}
                        request={request}
                        triggerClassName={headerMenuClasses}
                    />
                }
                onStatusChange={request}
            />
            {dialog}
        </>
    );
}

SystemJobPostShow.layout = {
    breadcrumbs: [{ title: 'Jobs', href: system.jobPosts() }],
};
