import { setLayoutProps } from '@inertiajs/react';
import { JobPostWizard } from '@/components/dashboard/job-post-wizard';
import type { JobPostFormProps } from '@/data/job-form';
import { jobs } from '@/routes/dashboard';

export default function DashboardNewJob(props: JobPostFormProps) {
    setLayoutProps({
        breadcrumbs: [
            { title: 'Jobs', href: jobs() },
            {
                title: props.jobPost ? 'Update job post' : 'New Job',
                href: '#',
            },
        ],
    });

    return <JobPostWizard {...props} />;
}
