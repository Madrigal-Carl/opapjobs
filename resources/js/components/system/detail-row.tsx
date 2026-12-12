import type { ReactNode } from 'react';

/** Label/value row inside a `<dl>` on the console side sheets. */
export function DetailRow({
    label,
    children,
}: {
    label: string;
    children: ReactNode;
}) {
    return (
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <dt className="text-[11px] font-semibold tracking-[0.06em] text-[var(--slate)] uppercase">
                {label}
            </dt>
            <dd className="min-w-0 text-right text-sm text-[var(--navy)]">
                {children}
            </dd>
        </div>
    );
}
