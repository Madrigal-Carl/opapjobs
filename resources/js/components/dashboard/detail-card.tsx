import { Link, type InertiaLinkProps } from '@inertiajs/react';
import { ChevronRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/**
 * White card with a titled header row: an optional icon, subtitle, `aside`
 * controls and a "more" link on the right. Used across the dashboard.
 */
export function DetailCard({
    title,
    subtitle,
    icon,
    aside,
    more,
    className,
    children,
}: {
    title: string;
    subtitle?: ReactNode;
    icon?: ReactNode;
    aside?: ReactNode;
    more?: { label: string; href: NonNullable<InertiaLinkProps['href']> };
    className?: string;
    children: ReactNode;
}) {
    return (
        <section
            className={cn(
                'min-w-0 rounded-[10px] border border-[#DBE3E5] bg-white',
                className,
            )}
        >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DBE3E5] px-5 py-4">
                <div className="min-w-0">
                    <h2 className="flex items-center gap-2 font-serif text-lg font-bold text-[#102A43]">
                        {icon}
                        {title}
                    </h2>
                    {subtitle && (
                        <p className="text-sm text-[#5D7180]">{subtitle}</p>
                    )}
                </div>
                {aside}
                {more && (
                    <Link
                        href={more.href}
                        className="inline-flex min-h-11 items-center gap-1 text-[15px] font-semibold text-[#1F6F66]! hover:text-[#102A43]!"
                    >
                        {more.label}
                        <ChevronRight
                            className="size-4"
                            strokeWidth={2}
                            aria-hidden="true"
                        />
                    </Link>
                )}
            </div>
            {children}
        </section>
    );
}

/** Icon tile + label + value, used in the "About the job" grid. */
export function DetailFact({
    icon,
    label,
    value,
    note,
}: {
    icon: ReactNode;
    label: string;
    value: string;
    note?: string;
}) {
    return (
        <div className="flex items-start gap-3 rounded-lg border border-[#EEF2F4] bg-[#FAFBFB] p-3.5">
            <span className="flex size-[34px] shrink-0 items-center justify-center rounded-lg bg-[#E6F4F2] text-[#1F6F66]">
                {icon}
            </span>
            <span>
                <span className="block text-[11px] font-semibold tracking-[0.08em] text-[#5D7180] uppercase">
                    {label}
                </span>
                <span className="block text-[15px] font-semibold text-[#102A43]">
                    {value}
                </span>
                {note && (
                    <span className="block text-[13px] text-[#5D7180]">
                        {note}
                    </span>
                )}
            </span>
        </div>
    );
}
