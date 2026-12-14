import type { ApplicationStageValue } from '@/types/dashboard-application';
import type { Pathway } from '@/types/agency';
import type { JobPostDisplayStatus } from '@/types/job-post';

export type SystemJobPostStatus = 'pending' | 'closed' | 'archived';

/** One row of the superadmin Job posts list (`SystemJobPostRowResource`). */
export type SystemJobPostRow = {
    id: number;
    job_title: string;
    work_location: string;
    job_order_number: string | null;
    recruitment_type: 'joborder' | 'manpooling';
    salary_currency: string | null;
    monthly_salary_min: string | null;
    monthly_salary_max: string | null;
    closing_date: string | null;
    created_at: string;
    display_status: JobPostDisplayStatus;
    status: SystemJobPostStatus;
    applications_count: number;
    agency: { id: number; name: string; pathway: Pathway } | null;
};

export type SystemJobPostFilters = {
    q: string | null;
    status: 'all' | JobPostDisplayStatus;
    agency: number | null;
    pathway: Pathway | null;
    sort: 'newest' | 'oldest' | 'closing' | 'title';
};

export type SystemJobPostKpis = {
    total: number;
    active: number;
    expired: number;
    closed: number;
    archived: number;
};

/** The superadmin job post page (`SystemJobPostRepository::details`). */
export type SystemJobPostDetails = Omit<
    SystemJobPostRow,
    'applications_count' | 'agency'
> & {
    vacant_positions: number;
    job_description: string;
    other_requirements: string | null;
    application_instructions: string | null;
    contact_person_name: string | null;
    contact_email: string | null;
    contact_phone: string | null;
    min_experience_years: number | null;
    max_experience_years: number | null;
    is_urgent: boolean;
    job_subcategory_id: number;
    contract_type: string;
    education_level: string;
    gender_requirement: string;
    updated_at: string;
    languages: { language: string; proficiency: string }[];
    category: string | null;
    poster: { id: number; name: string; email: string } | null;
    agency: {
        id: number;
        name: string;
        pathway: Pathway;
        headquarters_city: string | null;
        suspended: boolean;
    };
    stage_counts: Partial<Record<ApplicationStageValue, number>>;
    archived_applications: number;
    recent_applications: {
        id: number;
        applicant_user_id: number;
        applicant_name: string | null;
        applicant_email: string | null;
        availability: string | null;
        stage: ApplicationStageValue;
        submitted_at: string;
    }[];
    audit: {
        id: number;
        action: string;
        actor_name: string | null;
        created_at: string;
    }[];
};
