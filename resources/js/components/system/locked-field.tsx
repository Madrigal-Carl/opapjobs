import type { ReactNode } from 'react';
import { Lock } from 'lucide-react';
import { cn } from '@/lib/utils';

type LockedFieldProps = {
    /** What is locked, e.g. "Pathway". */
    label: string;
    /** The value shown in place of an editable control. */
    value: ReactNode;
    /**
     * The reason *and* the way out, e.g. "Pathway is locked because this
     * Agency has 14 job posts."
     */
    reason: string;
    className?: string;
    'data-testid'?: string;
};

/**
 * Read-only stand-in for a field the rules do not allow to change
 * (spec §5.4). Always states the reason rather than silently disabling the
 * control, and keeps the value legible so the record still reads correctly.
 */
export function LockedField({
    label,
    value,
    reason,
    className,
    'data-testid': testId,
}: LockedFieldProps) {
    return (
        <div className={cn('flex flex-col gap-2', className)}>
            <span className="flex items-center gap-1.5 text-[15px] font-semibold text-[#102A43]">
                {label}
                <Lock aria-label="Locked" className="size-4 text-[#5D7180]" />
            </span>

            <div className="flex min-h-12 items-center rounded-[10px] border border-dashed border-[#C9D3D8] bg-[#F9FBFB] px-3.5 py-2">
                <div className="text-base text-[#17334B]">{value}</div>
            </div>

            <p className="m-0 text-sm leading-snug text-[#5D7180]">{reason}</p>
            <span className="sr-only" data-testid={testId}>
                {label} is locked: {reason}
            </span>
        </div>
    );
}
