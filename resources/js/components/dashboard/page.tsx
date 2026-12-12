import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/**
 * Shared wrapper for dashboard pages: keeps the content away from the
 * edges of the sidebar inset and keeps the vertical rhythm consistent.
 */
export function DashboardPage({
    children,
    className,
}: {
    children: ReactNode;
    className?: string;
}) {
    return (
        <div
            className={cn(
                'flex flex-col gap-6 px-[clamp(16px,2.4vw,32px)] pt-6 pb-10',
                className,
            )}
        >
            {children}
        </div>
    );
}
