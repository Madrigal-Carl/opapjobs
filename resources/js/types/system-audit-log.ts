/** One row of the superadmin Audit log (`SystemAuditLogRowResource`). */
export type SystemAuditLogRow = {
    id: number;
    created_at: string;
    actor: { name: string; role: string | null };
    /** Plain English, e.g. "Suspended an account". */
    action: string;
    action_group: Exclude<SystemAuditLogFilters['action'], 'all'>;
    /** Null for actions done to no single record, e.g. a download. */
    subject: {
        type: string;
        id: number;
        /** Null when the record is gone. */
        name: string | null;
        url: string | null;
    } | null;
    changes: { label: string; from: string | null; to: string | null }[];
    ip_address: string | null;
};

export type SystemAuditLogFilters = {
    q: string | null;
    subject:
        | 'all'
        | 'account'
        | 'agency'
        | 'job_post'
        | 'application'
        | 'interview'
        | 'review'
        | 'category'
        | 'subcategory'
        | 'contact_message';
    action:
        | 'all'
        | 'added'
        | 'edited'
        | 'status'
        | 'archived'
        | 'other'
        | 'sign_ins'
        | 'views';
    /** Manila dates, yyyy-mm-dd, both included. */
    from: string | null;
    to: string | null;
};
