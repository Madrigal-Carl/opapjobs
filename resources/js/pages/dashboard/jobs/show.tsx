import { router, setLayoutProps } from '@inertiajs/react';
import { useState } from 'react';
import {
    ArchiveJobPostDialog,
    JobPostActionsMenu,
} from '@/components/dashboard/job-post-actions';
import {
    headerMenuClasses,
    JobPostDetail,
    shortJobTitle,
    type JobPostDetailProps,
} from '@/components/dashboard/job-post-detail';
import { applications, jobs } from '@/routes/dashboard';
import { edit, show as jobShow, status } from '@/routes/dashboard/jobs';

export default function DashboardJobShow(props: JobPostDetailProps) {
    const { jobPost } = props;
    const [archiveOpen, setArchiveOpen] = useState(false);

    setLayoutProps({
        breadcrumbs: [
            { title: 'Jobs', href: jobs() },
            {
                title: shortJobTitle(jobPost.job_title),
                href: jobShow(jobPost.id),
            },
        ],
    });

    return (
        <>
            <JobPostDetail
                {...props}
                editUrl={edit(jobPost.id).url}
                applicationsUrl={(q) => applications({ query: { q } }).url}
                menu={
                    <JobPostActionsMenu
                        showView={false}
                        post={jobPost}
                        triggerClassName={headerMenuClasses}
                    />
                }
                onStatusChange={(change) => {
                    if (change === 'archive') {
                        setArchiveOpen(true);
                    } else if (jobPost.display_status === 'expired') {
                        // Reposting an expired job needs a new closing date, set on the edit page.
                        router.get(edit(jobPost.id).url);
                    } else {
                        router.patch(
                            status(jobPost.id).url,
                            {},
                            { preserveScroll: true },
                        );
                    }
                }}
            />
            <ArchiveJobPostDialog
                post={jobPost}
                open={archiveOpen}
                onOpenChange={setArchiveOpen}
            />
        </>
    );
}

DashboardJobShow.layout = {
    breadcrumbs: [{ title: 'Jobs', href: jobs() }],
};
