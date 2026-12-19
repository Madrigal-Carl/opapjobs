import type { ReactNode } from 'react';

export const labelClass = 'text-base font-semibold text-[#17334B]';
export const optClass = 'text-[13px] font-medium text-[#5D7180]';
export const hintClass = 'text-sm text-[#5D7180]';
export const inputClass =
    'box-border h-[52px] w-full rounded-lg border border-[#C9D3D8] bg-white px-3.5 text-base text-[#17334B] placeholder:text-[#8394A0] focus:border-[#379F9A] focus:outline-3 focus:outline-[#A9DDD8] aria-invalid:border-[#C4373C]';

/** Label, optional tag, the control, then its error or hint. */
export function Field({
    id,
    label,
    optional = false,
    hint,
    error,
    children,
}: {
    id: string;
    label: string;
    optional?: boolean;
    hint?: string;
    error?: string;
    children: ReactNode;
}) {
    return (
        <div className="flex min-w-0 flex-col gap-2">
            <label htmlFor={id} className={labelClass}>
                {label}
                {optional && <span className={optClass}> (optional)</span>}
            </label>
            {children}
            {error ? (
                <p role="alert" className="text-sm font-medium text-[#C4373C]">
                    {error}
                </p>
            ) : (
                hint && <p className={hintClass}>{hint}</p>
            )}
        </div>
    );
}
