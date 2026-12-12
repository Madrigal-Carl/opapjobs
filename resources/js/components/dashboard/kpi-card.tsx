import { Link } from '@inertiajs/react';
import type { LucideIcon } from 'lucide-react';
import { TrendingDown, TrendingUp } from 'lucide-react';
import type { ReactNode } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

export type KpiTone =
    | 'blue'
    | 'violet'
    | 'purple'
    | 'orange'
    | 'emerald'
    | 'green'
    | 'teal'
    | 'amber'
    | 'red'
    | 'navy';

/** Canvas tones: [ink, tint]. violet/orange/emerald are older aliases. */
const TONES: Record<KpiTone, [string, string]> = {
    blue: ['#2F64C8', '#E5EDFB'],
    violet: ['#6A55C8', '#EEEAFB'],
    purple: ['#6A55C8', '#EEEAFB'],
    orange: ['#B86B12', '#FDF1DE'],
    amber: ['#B86B12', '#FDF1DE'],
    emerald: ['#1F7A4D', '#E2F3EA'],
    green: ['#1F7A4D', '#E2F3EA'],
    red: ['#C4373C', '#FCEDEC'],
    teal: ['#1F6F66', '#D9EEEB'],
    navy: ['#183B56', '#E6ECF1'],
};

const numberFormat = new Intl.NumberFormat('en-US');

export type KpiCardProps = {
    label: string;
    /** Numbers are formatted with thousands separators. */
    value: number | string;
    caption?: string;
    icon: LucideIcon;
    tone?: KpiTone;
    /** Makes the whole card a link. */
    href?: string;
    /**
     * `panel` (console) tints the icon on a soft tone ground and lifts the
     * value, so the tile reads as a raised panel on the console's tinted
     * canvas. The default `flat` keeps the agency dashboard's tiles exactly
     * as they are.
     */
    variant?: 'flat' | 'panel';
    /** Renders a skeleton instead of the figures. */
    loading?: boolean;
    trend?: { value: string; direction: 'up' | 'down' | 'flat' };
    className?: string;
    'data-testid'?: string;
};

/**
 * Single KPI tile: label + tone-colored icon on top, a large tabular
 * value, then an optional caption and trend line. Feature-agnostic —
 * pair with `KpiGrid` for the standard four-across row.
 */
export function KpiCard({
    label,
    value,
    caption,
    icon: Icon,
    tone = 'navy',
    href,
    variant = 'flat',
    loading = false,
    trend,
    className,
    ...props
}: KpiCardProps) {
    const formatted =
        typeof value === 'number' ? numberFormat.format(value) : value;
    const panel = variant === 'panel';

    const [ink, tint] = TONES[tone];

    const body = (
        <>
            <div className="flex items-start justify-between gap-3">
                <span className="text-[13px] text-[#3E5466]">{label}</span>
                {panel ? (
                    <span
                        className="flex size-7 shrink-0 items-center justify-center rounded-md"
                        style={{ background: tint, color: ink }}
                        aria-hidden="true"
                    >
                        <Icon className="size-4" strokeWidth={1.8} />
                    </span>
                ) : (
                    <Icon
                        className="size-[18px] shrink-0"
                        style={{ color: ink }}
                        strokeWidth={1.8}
                        aria-hidden="true"
                    />
                )}
            </div>
            {loading ? (
                <Skeleton className="h-8 w-20" aria-hidden="true" />
            ) : (
                <b className="font-serif text-[28px] leading-[1.15] font-extrabold tracking-[-0.02em] text-[#102A43] tabular-nums">
                    {formatted}
                </b>
            )}
            {(caption || trend) && (
                <div className="flex items-center gap-2">
                    {caption && (
                        <span className="text-xs text-[#5D7180]">
                            {caption}
                        </span>
                    )}
                    {trend && (
                        <span
                            className={cn(
                                'inline-flex items-center gap-0.5 text-xs font-medium',
                                trend.direction === 'up'
                                    ? 'text-[var(--success)]'
                                    : trend.direction === 'down'
                                      ? 'text-[var(--danger)]'
                                      : 'text-[var(--slate)]',
                            )}
                        >
                            {trend.direction === 'up' ? (
                                <TrendingUp
                                    className="size-3"
                                    aria-hidden="true"
                                />
                            ) : trend.direction === 'down' ? (
                                <TrendingDown
                                    className="size-3"
                                    aria-hidden="true"
                                />
                            ) : null}
                            {trend.value}
                        </span>
                    )}
                </div>
            )}
        </>
    );

    const classes = cn(
        'flex min-h-[112px] flex-col gap-1.5 rounded-[10px] border border-[#DBE3E5] bg-white p-4 text-[#17334B] shadow-[0_1px_2px_rgba(16,42,67,.05)]',
        href && 'transition-colors hover:border-[var(--teal)]',
        className,
    );

    if (href && !loading) {
        return (
            <Link href={href} className={classes} {...props}>
                {body}
            </Link>
        );
    }

    return (
        <div className={classes} {...props}>
            {body}
        </div>
    );
}

/** KPI row: as many 220px+ tiles as fit, like the canvas. */
export function KpiGrid({
    children,
    className,
}: {
    columns?: 1 | 2 | 3 | 4;
    children: ReactNode;
    className?: string;
}) {
    return (
        <div
            className={cn(
                'grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-4',
                className,
            )}
        >
            {children}
        </div>
    );
}
