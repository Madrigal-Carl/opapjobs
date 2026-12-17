import {
    InterviewsList,
    type InterviewsListProps,
} from '@/components/dashboard/interviews-list';
import { schedule as scheduleRoute } from '@/routes/dashboard';
import type { DashboardInterviewRow } from '@/types/dashboard-interview';

export default function DashboardSchedule(
    props: InterviewsListProps<DashboardInterviewRow>,
) {
    return <InterviewsList {...props} url={scheduleRoute().url} />;
}

DashboardSchedule.layout = {
    breadcrumbs: [
        {
            title: 'Schedule',
            href: scheduleRoute(),
        },
    ],
};
