import { cn } from '@/lib/utils';

/** The numbered step bar above a multi-step form; earlier steps stay clickable. */
export function StepBar({
    steps,
    current,
    onSelect,
    reachable = steps.length - 1,
}: {
    steps: string[];
    current: number;
    onSelect?: (index: number) => void;
    /** Highest step index that can be jumped to; later steps stay static. */
    reachable?: number;
}) {
    return (
        <nav
            aria-label="Steps"
            className="rounded-[10px] border border-[#DBE3E5] bg-white px-5 py-3 text-[#17334B]"
        >
            <ol className="flex flex-wrap items-center gap-y-2">
                {steps.map((title, index) => {
                    const done = index < current;
                    const isCurrent = index === current;
                    const content = (
                        <>
                            <span
                                aria-hidden="true"
                                className={cn(
                                    'flex size-7 shrink-0 items-center justify-center rounded-full border-2 text-[13px] font-bold',
                                    done &&
                                        'border-[#1F6F66] bg-[#E6F4F2] text-[#1F6F66]',
                                    isCurrent &&
                                        'border-[#1F6F66] bg-[#1F6F66] text-white',
                                    !done &&
                                        !isCurrent &&
                                        'border-[#C9D3D8] bg-white text-[#5D7180]',
                                )}
                            >
                                {done ? '✓' : index + 1}
                            </span>
                            <span
                                className={cn(
                                    'text-[15px] whitespace-nowrap',
                                    isCurrent
                                        ? 'font-bold text-[#102A43]'
                                        : done
                                          ? 'font-medium text-[#17334B]'
                                          : 'font-medium text-[#5D7180]',
                                )}
                            >
                                {title}
                            </span>
                        </>
                    );

                    return (
                        <li
                            key={title}
                            className="flex min-w-0 flex-[1_1_180px] items-center"
                        >
                            {onSelect &&
                            index !== current &&
                            index <= reachable ? (
                                <button
                                    type="button"
                                    onClick={() => onSelect(index)}
                                    className="flex min-h-11 shrink-0 cursor-pointer items-center gap-2.5"
                                >
                                    {content}
                                </button>
                            ) : (
                                <span
                                    aria-current={
                                        isCurrent ? 'step' : undefined
                                    }
                                    className="flex min-h-11 shrink-0 items-center gap-2.5"
                                >
                                    {content}
                                </span>
                            )}
                            {index < steps.length - 1 && (
                                <span
                                    aria-hidden="true"
                                    className={cn(
                                        'mx-3.5 h-0.5 min-w-4 flex-1 rounded-[1px]',
                                        done ? 'bg-[#379F9A]' : 'bg-[#DBE3E5]',
                                    )}
                                />
                            )}
                        </li>
                    );
                })}
            </ol>
        </nav>
    );
}
