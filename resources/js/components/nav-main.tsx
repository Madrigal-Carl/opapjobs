import { Link } from '@inertiajs/react';
import {
    SidebarGroup,
    SidebarGroupLabel,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
} from '@/components/ui/sidebar';
import { useCurrentUrl } from '@/hooks/use-current-url';
import type { NavItem } from '@/types';

/**
 * Nav item look: muted white when idle, a subtle white wash on hover and
 * a filled navy panel with an amber icon on the current route. The state
 * is driven by `data-[active=true]` / `aria-current="page"` so it is pure
 * CSS, and it also applies in the collapsed icon-only sidebar.
 */
const navItemClasses =
    'h-[46px] gap-3 rounded-lg border border-transparent px-4 text-[15px] font-semibold text-white transition-colors duration-150 motion-reduce:transition-none hover:bg-white/[0.06] hover:text-white focus-visible:ring-2 focus-visible:ring-[#F3B344] focus-visible:outline-none data-[active=true]:border-[#2E5072] data-[active=true]:bg-[#1C3E5E] data-[active=true]:font-bold data-[active=true]:text-white data-[active=true]:[&_svg]:text-[#F3B344] group-data-[collapsible=icon]:h-11! group-data-[collapsible=icon]:w-full! group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-0! [&_svg]:size-[18px]';

/** Space Mono uppercase group label; hidden when the rail is collapsed to icons. */
const groupLabelClasses =
    'h-auto px-4 pb-1.5 font-mono text-[10px] font-bold tracking-[0.12em] text-[#9FB3C4] uppercase group-data-[collapsible=icon]:hidden';

type NavGroup = {
    label: string;
    items: NavItem[];
};

/**
 * Buckets items by `group`, preserving first-seen order. Items without a
 * group land under the default label so existing navigation is unchanged.
 */
function groupItems(items: NavItem[]): NavGroup[] {
    const groups: NavGroup[] = [];
    const indexByLabel = new Map<string, NavGroup>();

    for (const item of items) {
        const label = item.group ?? 'Platform';
        let group = indexByLabel.get(label);

        if (!group) {
            group = { label, items: [] };
            indexByLabel.set(label, group);
            groups.push(group);
        }

        group.items.push(item);
    }

    return groups;
}

function NavItemRow({ item }: { item: NavItem }) {
    const { isCurrentUrl } = useCurrentUrl();

    // Prefix matching keeps /dashboard/jobs/new on "Job posts"
    // without bleeding into sibling sections.
    const isActive = isCurrentUrl(item.href, undefined, true);

    return (
        <SidebarMenuItem>
            <SidebarMenuButton
                asChild
                isActive={isActive}
                aria-current={isActive ? 'page' : undefined}
                className={navItemClasses}
                tooltip={{ children: item.title }}
            >
                <Link href={item.href} prefetch>
                    {item.icon && <item.icon strokeWidth={1.8} />}
                    <span className="group-data-[collapsible=icon]:hidden">
                        {item.title}
                    </span>
                    {item.badge ? (
                        <span
                            className="ml-auto inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-[#F3B344] px-2 text-[13px] font-bold text-[#102A43] tabular-nums group-data-[collapsible=icon]:hidden"
                            data-testid={`nav-badge-${item.title}`}
                        >
                            {item.badge}
                            <span className="sr-only"> new</span>
                        </span>
                    ) : null}
                </Link>
            </SidebarMenuButton>
        </SidebarMenuItem>
    );
}

function NavGroupSection({
    label,
    items,
    divider,
}: NavGroup & { divider: boolean }) {
    return (
        <SidebarGroup className="gap-1 p-0">
            {divider && (
                <div
                    aria-hidden="true"
                    className="mx-2 mb-3 h-px bg-[#2A4A66]"
                />
            )}
            <SidebarGroupLabel className={groupLabelClasses}>
                {label}
            </SidebarGroupLabel>
            <SidebarMenu className="gap-1">
                {items.map((item) => (
                    <NavItemRow key={item.title} item={item} />
                ))}
            </SidebarMenu>
        </SidebarGroup>
    );
}

export function NavMain({ items }: { items: NavItem[] }) {
    return (
        <nav aria-label="Dashboard" className="flex flex-col gap-4">
            {groupItems(items).map((group, index) => (
                <NavGroupSection
                    key={group.label}
                    label={group.label}
                    items={group.items}
                    divider={index > 0}
                />
            ))}
        </nav>
    );
}
