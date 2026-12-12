/**
 * Sent by `OverviewController` as `overview` to agency staff and admins.
 * Dates are ISO strings; `team` and `rating` are admin-only (null otherwise).
 */
export type HiringOverviewData = {
    is_admin: boolean;
    first_name: string;
    period: number;
    kpis: {
        new_applications: number;
        oldest_submitted_at: string | null;
        interviews_today: number;
        next_interview_at: string | null;
        results_to_record: number;
        oldest_result_at: string | null;
        closing_soon: number;
    };
    trend: { date: string; applications: number; endorsed: number }[];
    funnel: {
        applied: number;
        reviewed: number;
        shortlisted: number;
        interviewed: number;
        endorsed: number;
    };
    queue: {
        id: number;
        name: string;
        job: string;
        place: string;
        submitted_at: string;
    }[];
    interviews: {
        week: { date: string; count: number }[];
        today: {
            id: number;
            application_id: number;
            scheduled_at: string;
            name: string;
            job: string;
            mode: string;
        }[];
    };
    open_jobs: {
        id: number;
        title: string;
        place: string;
        filled: number;
        seats: number;
        new: number;
        closing_date: string | null;
    }[];
    review_speed: { week_start: string; days: number | null }[];
    team: {
        members: {
            id: number;
            name: string;
            last_login_at: string | null;
            reviewed: number;
        }[];
        used: number;
        limit: number | null;
    } | null;
    rating: {
        average: number | null;
        total: number;
        counts: Record<string, number>;
        agency_slug: string | null;
    } | null;
};

/** One day of the console overview's reference trend series. */
export type OverviewDayPoint = {
    date: string;
    applications: number;
    reviewed: number;
    interview: number;
    hired: number;
};

/** The superadmin "Platform overview", counted across every agency. */
export type SystemOverviewData = {
    agencies: { total: number; active: number; suspended: number };
    users: {
        total: number;
        active: number;
        suspended: number;
        roles: Record<'applicant' | 'agency' | 'admin' | 'superadmin', number>;
    };
    job_posts: {
        total: number;
        active: number;
        expired: number;
        closed: number;
        pathways: Partial<Record<'landbased' | 'seabased', number>>;
    };
    applications: {
        total: number;
        interview: number;
        hired: number;
        not_selected: number;
        stages: Record<
            | 'pending'
            | 'reviewed'
            | 'shortlisted'
            | 'for_interview'
            | 'endorsed',
            number
        >;
    };
    attention: {
        unverified_agencies: number;
        suspended_with_live_posts: number;
        suspended_example: string | null;
        expired_posts: number;
        suspended_users: number;
    };
    agency_totals: {
        staff: number;
        seats: number;
        active_posts: number;
        posts: number;
        applications: number;
        rating: number | null;
        reviews: number;
    };
    agency_rows: {
        id: number;
        name: string;
        city: string;
        pathway: 'landbased' | 'seabased';
        suspended: boolean;
        staff: number;
        seats: number;
        active_posts: number;
        posts: number;
        applications: number;
        rating: number | null;
        reviews: number;
    }[];
    applicants: {
        total: number;
        pathways: Record<'landbased' | 'seabased' | 'none', number>;
        availability: Record<
            | 'immediately'
            | 'within_2_weeks'
            | 'within_1_month'
            | 'more_than_1_month'
            | 'none',
            number
        >;
    };
    recent: {
        id: number;
        action: string;
        subject: string;
        subject_id: number;
        actor: string | null;
        change: string | null;
        created_at: string;
    }[];
};
