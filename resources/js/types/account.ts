export type AccountStatus = 'active' | 'suspended' | 'archived';
export type AccountRole = 'admin' | 'agency';
export type AccountSeats = { used: number; limit: number };

export const ACCOUNT_ROLE_LABELS: Record<AccountRole, string> = {
    admin: 'Agency admin',
    agency: 'Agency staff',
};

export type AccountRow = {
    id: number;
    name: string;
    email: string;
    phone?: string | null;
    status: AccountStatus;
    jobs_created: number;
    last_login_at?: string | null;
    created_at?: string | null;
    /** Sent to the agency's admin only. */
    notes?: string | null;
    /** The rest is sent to a superadmin only. */
    role?: AccountRole;
    agency?: { id: number; name: string };
    /** The agency's one admin, who can't be suspended or archived until someone takes over. */
    is_agency_admin?: boolean;
    /** Only then can a superadmin reset it. */
    two_factor_enabled?: boolean;
    /** Active staff of the same agency who can take over from its admin. */
    admin_candidates?: { id: number; name: string }[];
    created_by?: string | null;
    activity?: { id: number; title: string; created_at: string }[];
};

/** An agency a superadmin can add an account to. */
export type AccountAgency = {
    id: number;
    name: string;
    admin: string | null;
    seats: AccountSeats;
};
