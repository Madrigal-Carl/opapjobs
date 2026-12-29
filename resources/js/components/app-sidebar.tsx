import { Link, usePage } from '@inertiajs/react';
import {
    Activity,
    BriefcaseBusiness,
    Building2,
    CalendarClock,
    ClipboardList,
    Factory,
    Globe,
    History,
    Inbox,
    LayoutGrid,
    MessageSquareText,
    ShieldAlert,
    ShieldCheck,
    UserCog,
    UserRound,
    UserSearch,
    Users,
} from 'lucide-react';
import { NavMain } from '@/components/nav-main';
import { NavUser } from '@/components/nav-user';
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarHeader,
} from '@/components/ui/sidebar';
import {
    accounts,
    agencyProfile,
    applications,
    applicants,
    employers,
    jobs,
    overview,
    schedule,
} from '@/routes/dashboard';
import * as system from '@/routes/dashboard/system';
import type { NavItem } from '@/types';

const allNavItems: NavItem[] = [
    {
        title: 'Overview',
        href: overview(),
        icon: LayoutGrid,
        permissions: [
            'view hiring overview',
            'view platform overview',
            'view system overview',
        ],
    },
    {
        title: 'Job posts',
        href: jobs(),
        icon: BriefcaseBusiness,
        permissions: ['view jobs'],
    },
    {
        title: 'Employers',
        href: employers(),
        icon: Factory,
        permissions: ['managejob'],
    },
    {
        title: 'Applications',
        href: applications(),
        icon: Users,
        permissions: ['view applications'],
    },
    {
        title: 'Schedule',
        href: schedule(),
        icon: CalendarClock,
        permissions: ['view applications'],
    },
    {
        title: 'Applicants',
        href: applicants(),
        icon: UserSearch,
        permissions: ['view applicants'],
    },
    {
        title: 'Accounts',
        href: accounts(),
        icon: ShieldCheck,
        permissions: ['view accounts'],
    },
    {
        title: 'Agency profile',
        href: agencyProfile(),
        icon: Building2,
        permissions: ['view platform overview'],
    },
];

/**
 * Super Admin console. Every item is gated on the one superadmin-only
 * capability (docs §2.3); the server-side `can:` middleware is the real
 * gate and this filter is only cosmetic, exactly like the items above.
 *
 * Grouped with Space Mono labels so the three concerns stay separate:
 * records to manage, knobs to configure, and things to keep an eye on.
 */
const systemNavItems: NavItem[] = [
    // Manage
    {
        title: 'Overview',
        href: overview(),
        icon: LayoutGrid,
        group: 'Manage',
        permissions: ['view system overview'],
    },
    {
        title: 'Agencies',
        href: system.agencies(),
        icon: Building2,
        group: 'Manage',
        permissions: ['view system overview'],
    },
    {
        title: 'Job posts',
        href: system.jobPosts(),
        icon: BriefcaseBusiness,
        group: 'Manage',
        permissions: ['view system overview'],
    },
    {
        title: 'Reviews',
        href: system.reviews(),
        icon: MessageSquareText,
        group: 'Manage',
        permissions: ['view system overview'],
    },
    {
        title: 'Applications',
        href: system.applications(),
        icon: ClipboardList,
        group: 'Manage',
        permissions: ['view system overview'],
    },
    {
        title: 'Schedule',
        href: system.schedule(),
        icon: CalendarClock,
        group: 'Manage',
        permissions: ['view system overview'],
    },
    {
        title: 'Applicants',
        href: system.applicants(),
        icon: UserRound,
        group: 'Manage',
        permissions: ['view system overview'],
    },
    {
        title: 'Accounts',
        href: system.accounts(),
        icon: ShieldCheck,
        group: 'Manage',
        permissions: ['view system overview'],
    },
    {
        title: 'Superadmins',
        href: system.superadmins(),
        icon: UserCog,
        group: 'Manage',
        permissions: ['view system overview'],
    },

    // Configure
    {
        title: 'Categories',
        href: system.categories(),
        icon: ClipboardList,
        group: 'Configure',
        permissions: ['view system overview'],
    },

    // Monitor
    {
        title: 'Agency watchlist',
        href: system.watchlist(),
        icon: ShieldAlert,
        group: 'Monitor',
        permissions: ['view system overview'],
    },
    {
        title: 'Contact Us',
        href: system.contactMessages(),
        icon: Inbox,
        group: 'Monitor',
        permissions: ['view system overview'],
    },
    {
        title: 'Audit log',
        href: system.auditLog(),
        icon: History,
        group: 'Monitor',
        permissions: ['view system overview'],
    },
    {
        title: 'System health',
        href: system.health(),
        icon: Activity,
        group: 'Monitor',
        permissions: ['view system overview'],
    },
    // No Settings item: the console has no Settings screen of its own.
    // Account-level settings live with the signed-in user, so a console
    // link would only ever be a dead one.
];

export function AppSidebar() {
    const { auth, newContactMessages } = usePage().props;
    const { permissions } = auth;

    // Cosmetic filter only: the server-side can: middleware is the
    // real gate. An item is visible when the user has any of its
    // required permissions.
    const matchesPermission = (item: NavItem) =>
        item.permissions === undefined ||
        item.permissions.some((permission) => permissions.includes(permission));

    // The whole Platform list (Overview, Job posts, Applications, Applicants,
    // Accounts) is the agency admin's own navigation. A superadmin works
    // only from the console groups below, so none of it is shown to them —
    // that is also what stops Accounts and Applications showing up twice.
    //
    // "view system overview" doubles as the console signal: a superadmin
    // has no overview page to go home to.
    const isConsoleUser = permissions.includes('view system overview');
    // Most-used first for each role: staff work the application queue and
    // interviews; admins also run the job posts and their team.
    const navOrder = permissions.includes('view platform overview')
        ? [
              'Overview',
              'Applications',
              'Job posts',
              'Schedule',
              'Applicants',
              'Employers',
              'Accounts',
              'Agency profile',
          ]
        : [
              'Overview',
              'Applications',
              'Schedule',
              'Job posts',
              'Applicants',
              'Employers',
          ];
    // Items missing from the order list go last, never first.
    const navRank = (title: string) =>
        navOrder.includes(title) ? navOrder.indexOf(title) : navOrder.length;
    const mainNavItems = isConsoleUser
        ? []
        : allNavItems
              .filter(matchesPermission)
              .sort((a, b) => navRank(a.title) - navRank(b.title));
    const consoleNavItems = systemNavItems
        .filter(matchesPermission)
        .map((item) =>
            item.title === 'Contact Us'
                ? { ...item, badge: newContactMessages ?? 0 }
                : item,
        );

    return (
        <Sidebar
            collapsible="icon"
            variant="inset"
            className="[&_[data-sidebar=sidebar]]:gap-6 [&_[data-sidebar=sidebar]]:px-2 [&_[data-sidebar=sidebar]]:pt-3 [&_[data-sidebar=sidebar]]:pb-2 group-data-[collapsible=icon]:[&_[data-sidebar=sidebar]]:px-0"
        >
            <SidebarHeader className="p-0">
                <Link
                    href={overview()}
                    prefetch
                    className="flex items-center gap-3 rounded-lg px-2 py-1.5 text-white group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0"
                >
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#F3B344]">
                        <Globe
                            className="size-[18px] text-[#102A43]"
                            strokeWidth={1.8}
                            aria-hidden="true"
                        />
                    </span>
                    <span className="truncate text-[18px] font-bold group-data-[collapsible=icon]:hidden">
                        OPAP Jobs Abroad
                    </span>
                </Link>
            </SidebarHeader>

            <SidebarContent>
                {/* One NavMain for every item so the hairline dividers fall
                    between *all* groups — splitting them into two calls left
                    "Manage" without the divider its siblings get. With no
                    console items the array is just the original list, so
                    existing navigation is byte-identical. */}
                <NavMain items={[...mainNavItems, ...consoleNavItems]} />
            </SidebarContent>

            <SidebarFooter className="mt-auto p-0">
                <NavUser />
            </SidebarFooter>
        </Sidebar>
    );
}
