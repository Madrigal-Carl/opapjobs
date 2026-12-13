import { usePage } from '@inertiajs/react';
import { ChevronsUpDown } from 'lucide-react';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
    useSidebar,
} from '@/components/ui/sidebar';
import { UserMenuContent } from '@/components/user-menu-content';
import { useIsMobile } from '@/hooks/use-mobile';
import type { User } from '@/types';

const ROLE_LABELS: Record<string, string> = {
    agency: 'Agency staff',
    admin: 'Admin',
    superadmin: 'Super Admin',
    applicant: 'Applicant',
};

function roleLabelFor(user: User, roles: string[]): string {
    const role = roles[0];

    return (role && ROLE_LABELS[role]) || user.name;
}

export function NavUser() {
    const { auth } = usePage().props;
    const { state } = useSidebar();
    const isMobile = useIsMobile();

    if (!auth.user) {
        return null;
    }

    return (
        <SidebarMenu>
            <SidebarMenuItem>
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <SidebarMenuButton
                            size="lg"
                            className="h-[52px] gap-3 rounded-[10px] bg-[#183B56] px-3 text-white group-data-[collapsible=icon]:h-[52px]! group-data-[collapsible=icon]:w-full! group-data-[collapsible=icon]:justify-center! group-data-[collapsible=icon]:rounded-none group-data-[collapsible=icon]:bg-transparent! group-data-[collapsible=icon]:p-0! hover:bg-[#1C3E5E] hover:text-white data-[state=open]:bg-[#1C3E5E]"
                            data-test="sidebar-menu-button"
                        >
                            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#F3B344] text-[15px] font-bold text-[#102A43]">
                                {auth.user.name.charAt(0).toUpperCase()}
                            </span>
                            <span className="grid flex-1 text-left text-[15px] leading-tight font-semibold group-data-[collapsible=icon]:hidden">
                                <span className="truncate">
                                    {roleLabelFor(auth.user, auth.roles)}
                                </span>
                            </span>
                            <ChevronsUpDown
                                className="ml-auto size-4 text-[#9FB3C4] group-data-[collapsible=icon]:hidden"
                                strokeWidth={2}
                            />
                        </SidebarMenuButton>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent
                        className="w-(--radix-dropdown-menu-trigger-width) min-w-56 rounded-lg"
                        align="end"
                        side={
                            isMobile
                                ? 'bottom'
                                : state === 'collapsed'
                                  ? 'left'
                                  : 'bottom'
                        }
                    >
                        <UserMenuContent user={auth.user} />
                    </DropdownMenuContent>
                </DropdownMenu>
            </SidebarMenuItem>
        </SidebarMenu>
    );
}
