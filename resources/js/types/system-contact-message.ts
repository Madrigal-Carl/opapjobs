/** One row of the superadmin Contact Us list (`SystemContactMessageRowResource`). */
export type SystemContactMessageRow = {
    id: number;
    /** Guests may leave their name blank. */
    name: string | null;
    email: string;
    message: string;
    /** Sent while signed in to an applicant account. */
    is_applicant: boolean;
    /** Sent about an agency or employer listing. */
    is_listing_report: boolean;
    /** The reported job post, when sent from its page. */
    job: { id: number; title: string } | null;
    status: 'new' | 'open' | 'resolved';
    created_at: string;
    /** False once the sender deleted their account. */
    can_reply: boolean;
    replies: {
        id: number;
        author: string | null;
        body: string;
        created_at: string;
    }[];
};

export type SystemContactMessageFilters = {
    q: string | null;
    status: 'all' | 'new' | 'open' | 'resolved';
    sort: 'newest' | 'oldest';
};

export type SystemContactMessageKpis = {
    new: number;
    listing_reports: number;
    open: number;
    resolved: number;
};
