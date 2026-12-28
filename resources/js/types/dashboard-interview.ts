export type InterviewStatusValue =
    | 'scheduled'
    | 'attended'
    | 'not_attended'
    | 'cancelled'
    | 'rescheduled';

export type InterviewModeValue = 'in_person' | 'online' | 'phone';

export const INTERVIEW_STATUS_LABELS: Record<InterviewStatusValue, string> = {
    scheduled: 'Scheduled',
    attended: 'Attended',
    not_attended: 'Not Attended',
    cancelled: 'Cancelled',
    rescheduled: 'Rescheduled',
};

export const INTERVIEW_MODE_LABELS: Record<InterviewModeValue, string> = {
    in_person: 'In person',
    online: 'Online',
    phone: 'Phone',
};

export type InterviewReplyValue = 'confirmed' | 'declined' | 'move_requested';

/** The applicant's answer, as staff read it. */
export const INTERVIEW_REPLY_LABELS: Record<InterviewReplyValue, string> = {
    confirmed: 'Applicant confirmed',
    declined: 'Applicant can’t attend',
    move_requested: 'Applicant asked to move it',
};

/** One booked slot, as sent by ApplicationInterviewResource. */
export type DashboardInterview = {
    id: number;
    application_id: number;
    scheduled_at: string;
    timezone: string;
    duration_minutes: number | null;
    mode: InterviewModeValue;
    location: string | null;
    meeting_link: string | null;
    interviewer_name: string | null;
    contact_person_name: string | null;
    contact_phone: string | null;
    notes: string | null;
    cancellation_reason: string | null;
    status: InterviewStatusValue;
    applicant_reply: InterviewReplyValue | null;
    applicant_reply_note: string | null;
    can_update: boolean;
};

export type DashboardInterviewRow = DashboardInterview & {
    applicant_name: string;
    job_title: string;
    job_order_number: string | null;
    can_reschedule: boolean;
};

/** A superadmin row: the staff row plus the Agency. */
export type SystemInterviewRow = DashboardInterviewRow & {
    agency: { id: number; name: string } | null;
};

export type DashboardInterviewFilters = {
    q: string | null;
    status: InterviewStatusValue | null;
    sort: 'upcoming' | 'newest' | 'oldest';
    per_page: number;
};

export type DashboardInterviewKpis = {
    today: number;
    upcoming: number;
    attended: number;
    not_attended: number;
};

/** "Thu, Dec 10, 2026, 9:30 AM GMT+8" in the zone the interview was booked in. */
export function formatInterviewTime(interview: {
    scheduled_at: string;
    timezone: string;
}): string {
    return new Intl.DateTimeFormat('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        timeZone: interview.timezone,
        timeZoneName: 'short',
    }).format(new Date(interview.scheduled_at));
}
