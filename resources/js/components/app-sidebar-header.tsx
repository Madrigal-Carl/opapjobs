import { usePage } from '@inertiajs/react';
import { Breadcrumbs } from '@/components/breadcrumbs';
import { NotificationBell } from '@/components/notifications/notification-bell';
import { SidebarTrigger } from '@/components/ui/sidebar';
import type { BreadcrumbItem as BreadcrumbItemType } from '@/types';

/**
 * Dashboard top bar: 56px, white, hairline bottom border. Holds the
 * sidebar toggle, the current page name and the notifications bell.
 */
export function AppSidebarHeader({
    breadcrumbs = [],
}: {
    breadcrumbs?: BreadcrumbItemType[];
}) {
    const user = usePage().props.auth.user;

    return (
        <header className="flex h-14 shrink-0 items-center gap-3 border-b border-[#DBE3E5] bg-white px-[clamp(16px,2.4vw,32px)] text-[15px] text-[#17334B] [&_[data-slot=breadcrumb-page]]:text-[15px] [&_[data-slot=breadcrumb-page]]:font-medium [&_[data-slot=breadcrumb-page]]:text-[#183B56] [&_ol]:text-[15px]">
            <SidebarTrigger className="-ml-3 size-11 text-[#5D7180] [&_svg]:size-[18px]" />
            <Breadcrumbs breadcrumbs={breadcrumbs} />
            {user && (
                <div className="ml-auto">
                    <NotificationBell userId={user.id} variant="dashboard" />
                </div>
            )}
        </header>
    );
}
