import { Link } from '@inertiajs/react';
import type { InertiaLinkProps } from '@inertiajs/react';
import { ChevronLeft, ChevronRight, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

type Href = InertiaLinkProps['href'];

function NeighbourLink({
    href,
    label,
    icon: Icon,
}: {
    href: Href | null;
    label: string;
    icon: LucideIcon;
}) {
    const box =
        'inline-flex size-10 items-center justify-center rounded-md border border-[#DBE3E5] bg-white text-[#183B56]!';

    return href ? (
        <Link
            href={href}
            aria-label={label}
            className={cn(box, 'hover:border-[#379F9A] hover:text-[#1F6F66]!')}
        >
            <Icon className="size-4" strokeWidth={2} aria-hidden="true" />
        </Link>
    ) : (
        <span aria-hidden="true" className={cn(box, 'opacity-40')}>
            <Icon className="size-4" strokeWidth={2} />
        </span>
    );
}

/**
 * Top bar of a record page: a back link, the record's label and
 * previous / next arrows through the list it came from.
 */
export function RecordNav({
    backHref,
    backLabel,
    backTestId,
    label,
    previous,
    next,
    previousLabel,
    nextLabel,
    children,
}: {
    backHref: Href;
    backLabel: string;
    backTestId?: string;
    label: ReactNode;
    previous: Href | null;
    next: Href | null;
    previousLabel: string;
    nextLabel: string;
    /** Extra controls placed before the label, e.g. a Save button. */
    children?: ReactNode;
}) {
    return (
        <div className="flex flex-wrap items-center justify-between gap-2">
            <Link
                href={backHref}
                data-testid={backTestId}
                className="inline-flex min-h-10 items-center gap-1.5 text-[15px] font-medium text-[#183B56]! hover:text-[#1F6F66]!"
            >
                <ChevronLeft
                    className="size-4"
                    strokeWidth={2}
                    aria-hidden="true"
                />
                {backLabel}
            </Link>
            <div className="flex items-center gap-2">
                {children}
                <span className="font-mono text-xs text-[#5D7180]">
                    {label}
                </span>
                <NeighbourLink
                    href={previous}
                    label={previousLabel}
                    icon={ChevronLeft}
                />
                <NeighbourLink
                    href={next}
                    label={nextLabel}
                    icon={ChevronRight}
                />
            </div>
        </div>
    );
}
