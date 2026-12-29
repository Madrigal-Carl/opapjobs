export type Availability =
    | 'immediately'
    | 'within_2_weeks'
    | 'within_1_month'
    | 'more_than_1_month';

export const AVAILABILITY_LABELS: Record<Availability, string> = {
    immediately: 'Immediately',
    within_2_weeks: 'Within 2 weeks',
    within_1_month: 'Within 1 month',
    more_than_1_month: 'More than 1 month',
};

/** The parts of a job post the console's close, reopen, archive and restore dialogs name. */
export type JobPostRecord = {
    jobTitle: string;
    closingDate: string | null;
};
