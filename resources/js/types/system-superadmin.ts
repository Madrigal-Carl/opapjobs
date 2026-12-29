/** One row of the superadmins page (`SuperadminRowResource`). */
export type SuperadminRow = {
    id: number;
    name: string;
    email: string;
    is_self: boolean;
    status: 'active' | 'invited' | 'suspended';
    two_factor_enabled: boolean;
    last_login_at: string | null;
};
