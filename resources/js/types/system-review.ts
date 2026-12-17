/** One row of the superadmin Reviews list (`SystemReviewRowResource`). */
export type SystemReviewRow = {
    id: number;
    rating: number;
    review_text: string | null;
    created_at: string;
    status: 'live' | 'hidden' | 'archived';
    edited_at: string | null;
    edited_by: { name: string } | null;
    hidden_at: string | null;
    hidden_by: { name: string } | null;
    hidden_reason: string | null;
    reviewer: {
        id: number;
        name: string;
        email: string;
        /** False when the applicant hides their profile or is suspended. */
        has_profile: boolean;
    } | null;
    agency: { id: number; name: string; city: string | null } | null;
    /** The agency's visible, non-archived reviews, for before/after counts. */
    agency_live: { count: number; rating_sum: number };
};

export type SystemReviewFilters = {
    q: string | null;
    rating: number | null;
    status: 'all' | 'live' | 'hidden' | 'edited' | 'archived';
    sort: 'newest' | 'oldest' | 'highest' | 'lowest';
};

export type SystemReviewKpis = {
    average: number | null;
    live: number;
    five_star_share: number;
    hidden: number;
};
