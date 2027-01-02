import type { ApplicationActivity } from '@/types/application-draft';
import type { Auth } from '@/types/auth';

declare module 'react' {
    interface InputHTMLAttributes<T> {
        passwordrules?: string;
    }
}

declare module '@inertiajs/core' {
    export interface InertiaConfig {
        sharedPageProps: {
            name: string;
            auth: Auth;
            /** True for staff whose agency is suspended or archived: they can look but not change anything. */
            agencyUnavailable: boolean;
            sidebarOpen: boolean;
            /** The signed-in applicant's job post ids per My Jobs tab; `null` for everyone else. */
            applicantActivity?: ApplicationActivity | null;
            /** Unread Contact Us messages; a number for the superadmin only. */
            newContactMessages?: number | null;
            /** The superadmin's notice about planned work, or `null`. */
            siteNotice?: { message: string; until: string } | null;
            /** The count on the notifications bell; `null` when signed out. */
            unreadNotifications?: number | null;
            [key: string]: unknown;
        };
    }
}
