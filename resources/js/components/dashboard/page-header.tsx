import { Link, type InertiaLinkProps } from '@inertiajs/react';
import type { LucideIcon } from 'lucide-react';
import { Plus } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export type PageHeaderAction = {
    label: string;
    /** Icon rendered left of the label. Defaults to `Plus`. */
    icon?: LucideIcon;
    /** Route or URL; renders an Inertia link. */
    href?: NonNullable<InertiaLinkProps['href']>;
    onClick?: () => void;
    /** Optional test id placed on the rendered button. */
    testId?: string;
    /** Only for `onClick` actions: a link cannot be disabled. */
    disabled?: boolean;
    /** Hover hint, e.g. why the action is disabled. */
    title?: string;
};

type PageHeaderProps = {
    title: ReactNode;
    subtitle?: ReactNode;
    /** Shown above the title, e.g. a back link. */
    eyebrow?: ReactNode;
    /** Record pages: a `PageHeaderTile` left of the title. */
    leading?: ReactNode;
    /** Status pills shown beside the title. */
    badges?: ReactNode;
    /** Record pages: a row of `PageHeaderMeta` items under the subtitle. */
    meta?: ReactNode;
    /** The amber primary action, placed last on the right. */
    action?: PageHeaderAction;
    /** Other controls placed before the primary action. */
    actions?: ReactNode;
    /** Darker title and body copy, used on the carded headers. */
    tone?: 'agency' | 'console';
    /** Draw the header as a white card. */
    card?: boolean;
    className?: string;
    'data-testid'?: string;
};

/**
 * Heading for every dashboard page: the title (Manrope, 32px) and an
 * optional subtitle on the left, then any controls and the amber primary
 * action on the right. Below `sm` the right slot drops under the title.
 */
export function PageHeader({
    title,
    subtitle,
    eyebrow,
    leading,
    badges,
    meta,
    action,
    actions,
    tone = 'agency',
    card = false,
    className,
    ...props
}: PageHeaderProps) {
    const Icon = action?.icon ?? Plus;
    const icon = <Icon className="size-4" strokeWidth={2} aria-hidden="true" />;

    const primary =
        action === undefined ? null : action.href !== undefined ? (
            <Button asChild size="md" data-testid={action.testId}>
                <Link href={action.href} onClick={action.onClick}>
                    {icon}
                    {action.label}
                </Link>
            </Button>
        ) : (
            <Button
                type="button"
                onClick={action.onClick}
                disabled={action.disabled}
                title={action.title}
                size="md"
                data-testid={action.testId}
            >
                {icon}
                {action.label}
            </Button>
        );

    return (
        <header
            className={cn(
                'flex flex-wrap items-center justify-between gap-4',
                tone === 'agency' && 'items-start',
                card &&
                    'rounded-[10px] border border-[#DBE3E5] bg-white px-5 py-6',
                className,
            )}
            {...props}
        >
            <div className="flex min-w-0 flex-[1_1_360px] items-center gap-[18px]">
                {leading}
                <div className="flex min-w-0 flex-col gap-1">
                    {eyebrow}
                    <div className="flex flex-wrap items-center gap-2.5">
                        <h1
                            className={cn(
                                'font-serif text-[32px] leading-[1.15] font-extrabold tracking-[-0.03em]',
                                tone === 'agency'
                                    ? 'text-[#183B56]'
                                    : 'text-[#102A43]',
                            )}
                        >
                            {title}
                        </h1>
                        {badges}
                    </div>
                    {subtitle && (
                        <p
                            className={cn(
                                'text-[15px]',
                                tone === 'agency'
                                    ? 'text-[#5D7180]'
                                    : 'text-[#3E5466]',
                            )}
                        >
                            {subtitle}
                        </p>
                    )}
                    {meta && (
                        <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1.5 text-sm text-[#3E5466]">
                            {meta}
                        </div>
                    )}
                </div>
            </div>
            {(actions || primary) && (
                <div className="flex flex-wrap items-center gap-3">
                    {actions}
                    {primary}
                </div>
            )}
        </header>
    );
}

/** The 68px navy tile left of a record title: initials or an icon. */
export function PageHeaderTile({
    round = false,
    children,
}: {
    /** Round for people, rounded square for agencies and jobs. */
    round?: boolean;
    children: ReactNode;
}) {
    return (
        <span
            aria-hidden="true"
            className={cn(
                'flex size-[68px] shrink-0 items-center justify-center bg-[#183B56] font-serif text-2xl font-extrabold text-[#F3B344] [&_svg]:size-8',
                round ? 'rounded-full' : 'rounded-[14px]',
            )}
        >
            {children}
        </span>
    );
}

/** One icon + text item in a record header's meta row; a link when `href` is set. */
export function PageHeaderMeta({
    icon: Icon,
    href,
    children,
}: {
    icon: LucideIcon;
    href?: string;
    children: ReactNode;
}) {
    const content = (
        <>
            <Icon
                className="size-[15px] shrink-0 text-[#5D7180]"
                strokeWidth={2}
                aria-hidden="true"
            />
            {children}
        </>
    );

    return href ? (
        <a
            href={href}
            className="inline-flex min-w-0 items-center gap-1.5 text-[#183B56]! hover:text-[#1F6F66]!"
        >
            {content}
        </a>
    ) : (
        <span className="inline-flex min-w-0 items-center gap-1.5">
            {content}
        </span>
    );
}
