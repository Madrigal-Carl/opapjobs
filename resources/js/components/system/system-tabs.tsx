import { cn } from '@/lib/utils';

export type SystemTabEntry = {
    id: string;
    label: string;
    /** Shown as a small grey count after the label. */
    count?: number;
};

/**
 * Section switcher for the console's detail screens (Agencies, Job posts,
 * Applicants all need one).
 *
 * The three screens each carried their own copy of this strip, and each one
 * signalled the active tab with a white pill on a grey ground — the one
 * indicator that tells you where you are was the faintest thing on screen.
 * The active tab now takes the console's teal (`--teal-light` ground with
 * `--teal-ink` text), so selection reads at a glance and matches the
 * SUPER ADMIN chip.
 *
 * It is a real ARIA tablist: `role="tab"` buttons with `aria-selected`, and
 * the container labelled per screen. Tab panels stay the caller's job —
 * they carry the ids and `aria-labelledby` the pages already set up.
 */
export function SystemTabs({
    tabs,
    value,
    onChange,
    ariaLabel,
    testIdPrefix,
    'data-testid': testId,
    className,
    variant = 'teal',
}: {
    /** `readonly` so the page-level `TABS` consts fit without a spread. */
    tabs: readonly SystemTabEntry[];
    value: string;
    onChange: (next: string) => void;
    ariaLabel: string;
    /** e.g. `agency` renders `tab-agency-overview`. */
    testIdPrefix: string;
    /** Container testid, e.g. `agency-tabs`. */
    'data-testid'?: string;
    className?: string;
    /** `navy` fills the active tab solid navy (Agency detail). */
    variant?: 'teal' | 'navy';
}) {
    return (
        <div
            role="tablist"
            aria-label={ariaLabel}
            data-testid={testId}
            className={cn(
                'flex flex-wrap gap-1 rounded-[10px] border border-[#DBE3E5] bg-white p-1',
                className,
            )}
        >
            {tabs.map((entry) => {
                const active = entry.id === value;

                return (
                    <button
                        key={entry.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => onChange(entry.id)}
                        data-testid={`tab-${testIdPrefix}-${entry.id}`}
                        className={cn(
                            'flex cursor-pointer items-center gap-2 text-base! motion-safe:transition-colors',
                            'focus-visible:ring-2 focus-visible:ring-[var(--teal)]/40 focus-visible:outline-none',
                            variant === 'navy'
                                ? 'min-h-11 rounded-[7px] px-4'
                                : 'min-h-9 rounded-md px-3.5',
                            active
                                ? variant === 'navy'
                                    ? 'bg-[#102A43] font-semibold! text-white'
                                    : 'bg-[#D9EEEB] text-[#1F6F66]'
                                : 'text-[#3E5466] hover:bg-[#F4F7F8] hover:text-[#102A43]',
                        )}
                    >
                        {entry.label}
                        {entry.count !== undefined && (
                            <span
                                className={cn(
                                    'rounded-full px-2 text-[13px] font-semibold',
                                    active
                                        ? 'bg-white/15 text-white'
                                        : 'bg-[#EEF2F4] text-[#3E5466]',
                                )}
                            >
                                {entry.count}
                            </span>
                        )}
                    </button>
                );
            })}
        </div>
    );
}
