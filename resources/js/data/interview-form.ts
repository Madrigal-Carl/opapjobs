import { z } from 'zod';
import { normalizeStaffPhone } from '@/data/staff-account-form';
import type {
    DashboardInterview,
    InterviewModeValue,
} from '@/types/dashboard-interview';

export const INTERVIEW_NOTES_MAX = 1000;

/** Mirrors the backend `contact_phone` rule in ScheduleInterviewRequest. */
const PHONE_PATTERN = /^\+?[0-9\s().-]{7,32}$/;

const optionalText = (label: string, max = 255) =>
    z
        .string()
        .max(
            max,
            `Keep the ${label} to ${max.toLocaleString()} characters or fewer.`,
        );

/**
 * Client-side rules for the interview dialog. Messages match
 * ScheduleInterviewRequest::messages() so both layers read the same.
 */
export const interviewFormSchema = z
    .object({
        scheduled_date: z
            .string()
            .min(1, 'Choose the interview date and time.'),
        scheduled_time: z
            .string()
            .min(1, 'Choose the interview date and time.'),
        duration_minutes: z.string().refine((value) => {
            if (value.trim() === '') {
                return true;
            }
            const minutes = Number(value);

            return Number.isInteger(minutes) && minutes >= 15 && minutes <= 480;
        }, 'Enter a duration between 15 and 480 minutes.'),
        mode: z.enum(['in_person', 'online', 'phone']),
        location: optionalText('location'),
        meeting_link: optionalText('meeting link', 2048),
        interviewer_name: optionalText('interviewer name'),
        contact_person_name: optionalText('contact person'),
        contact_phone: z.string().refine((value) => {
            const phone = normalizeStaffPhone(value);

            return phone === '' || PHONE_PATTERN.test(phone);
        }, 'Enter a valid phone number.'),
        notes: optionalText('notes', INTERVIEW_NOTES_MAX),
    })
    .superRefine((form, context) => {
        const start = interviewStart(form);
        if (start !== null && start.getTime() <= Date.now()) {
            context.addIssue({
                code: 'custom',
                path: ['scheduled_date'],
                message: 'Choose a date and time in the future.',
            });
        }
        if (form.mode === 'in_person' && form.location.trim() === '') {
            context.addIssue({
                code: 'custom',
                path: ['location'],
                message: 'Enter where the interview will take place.',
            });
        }
        if (form.mode === 'online') {
            const link = form.meeting_link.trim();
            if (link === '') {
                context.addIssue({
                    code: 'custom',
                    path: ['meeting_link'],
                    message: 'Enter the meeting link for the online interview.',
                });
            } else if (!/^https?:\/\/\S+$/i.test(link)) {
                context.addIssue({
                    code: 'custom',
                    path: ['meeting_link'],
                    message:
                        'Enter a valid meeting link, starting with https://.',
                });
            }
        }
    });

export type InterviewForm = z.infer<typeof interviewFormSchema>;

export const INTERVIEW_FORM_FIELDS: (keyof InterviewForm)[] = [
    'scheduled_date',
    'scheduled_time',
    'duration_minutes',
    'mode',
    'location',
    'meeting_link',
    'interviewer_name',
    'contact_person_name',
    'contact_phone',
    'notes',
];

/** Server field names that land on a different form field. */
export const INTERVIEW_SERVER_FIELD_ALIASES: Record<
    string,
    keyof InterviewForm
> = {
    scheduled_at: 'scheduled_date',
    timezone: 'scheduled_date',
};

/** The date and time inputs read as the browser's local time. */
function interviewStart(form: {
    scheduled_date: string;
    scheduled_time: string;
}): Date | null {
    if (form.scheduled_date === '' || form.scheduled_time === '') {
        return null;
    }
    const start = new Date(`${form.scheduled_date}T${form.scheduled_time}`);

    return Number.isNaN(start.getTime()) ? null : start;
}

const pad = (value: number) => String(value).padStart(2, '0');

/** A blank form, or one pre-filled from the slot being rescheduled (date and time left for the new slot). */
export function interviewFormFrom(
    previous: DashboardInterview | null,
): InterviewForm {
    return {
        scheduled_date: '',
        scheduled_time: '',
        duration_minutes: previous?.duration_minutes
            ? String(previous.duration_minutes)
            : '60',
        mode: (previous?.mode ?? 'in_person') as InterviewModeValue,
        location: previous?.location ?? '',
        meeting_link: previous?.meeting_link ?? '',
        interviewer_name: previous?.interviewer_name ?? '',
        contact_person_name: previous?.contact_person_name ?? '',
        contact_phone: previous?.contact_phone ?? '',
        notes: previous?.notes ?? '',
    };
}

/** Today's date as the `min` of the date input. */
export function todayInputValue(): string {
    const now = new Date();

    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function toInterviewPayload(form: InterviewForm) {
    const start = interviewStart(form);

    return {
        scheduled_at: start?.toISOString() ?? '',
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        duration_minutes:
            form.duration_minutes.trim() === ''
                ? null
                : Number(form.duration_minutes),
        mode: form.mode,
        location: form.mode === 'in_person' ? form.location.trim() : null,
        meeting_link: form.mode === 'online' ? form.meeting_link.trim() : null,
        interviewer_name: form.interviewer_name.trim() || null,
        contact_person_name: form.contact_person_name.trim() || null,
        contact_phone: normalizeStaffPhone(form.contact_phone) || null,
        notes: form.notes.trim() || null,
    };
}
