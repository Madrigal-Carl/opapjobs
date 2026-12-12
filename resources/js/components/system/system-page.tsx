import type { ReactNode } from 'react';
import { DashboardPage } from '@/components/dashboard/page';
import { cn } from '@/lib/utils';

/** Content wrapper for every console screen; same cream canvas as the agency dashboard. */
export function SystemPage({
    children,
    className,
}: {
    children: ReactNode;
    className?: string;
}) {
    return (
        <DashboardPage
            className={cn(
                'min-h-full px-[clamp(16px,1.8vw,24px)] pt-4',
                className,
            )}
        >
            {children}
        </DashboardPage>
    );
}
