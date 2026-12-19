import { usePage } from '@inertiajs/react';
import type { ReactNode } from 'react';
import AppLayout from '@/layouts/app-layout';
import PublicLayout from '@/layouts/public-layout';

/**
 * Settings and password confirmation are shared by every role: staff see
 * them inside the dashboard, applicants inside the public site they came from.
 */
export default function AccountLayout({ children }: { children: ReactNode }) {
    const { auth } = usePage().props;

    if (auth.permissions?.includes('access dashboard')) {
        return <AppLayout>{children}</AppLayout>;
    }

    return (
        <PublicLayout className="applicant-page" footer={false}>
            {children}
        </PublicLayout>
    );
}
