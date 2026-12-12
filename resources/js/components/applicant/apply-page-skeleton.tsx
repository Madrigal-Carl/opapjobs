import { Skeleton } from '@/components/ui/skeleton';

export function ApplyPageSkeleton({ stepCount }: { stepCount: number }) {
    const block = 'motion-reduce:animate-none';

    return (
        <div
            className="mx-auto box-border flex max-w-[1104px] flex-col gap-6 px-[clamp(16px,4vw,32px)] pt-4 pb-[72px]"
            aria-busy="true"
            data-testid="skeleton-apply-page"
        >
            <p className="sr-only" role="status">
                Loading your application…
            </p>
            <div className="flex flex-col gap-3" aria-hidden="true">
                <Skeleton className={`h-11 w-32 ${block}`} />
                <div className="flex flex-col gap-6 rounded-lg border border-[#DBE3E5] bg-white px-4 py-5 md:px-8 md:py-7">
                    <div className="flex items-center gap-4">
                        <Skeleton
                            className={`size-12 shrink-0 md:size-16 ${block}`}
                        />
                        <div className="grid flex-1 gap-3">
                            <Skeleton className={`h-3 w-28 ${block}`} />
                            <Skeleton
                                className={`h-7 w-3/4 max-w-md ${block}`}
                            />
                            <Skeleton
                                className={`h-4 w-full max-w-sm ${block}`}
                            />
                        </div>
                    </div>
                    <div
                        className="grid gap-2"
                        style={{
                            gridTemplateColumns: `repeat(${stepCount}, minmax(0, 1fr))`,
                        }}
                    >
                        {Array.from({ length: stepCount }, (_, index) => (
                            <div className="grid gap-2.5" key={index}>
                                <Skeleton
                                    className={`h-1.5 w-full rounded-full ${block}`}
                                />
                                <Skeleton
                                    className={`h-7 w-full max-w-28 ${block}`}
                                />
                            </div>
                        ))}
                    </div>
                </div>
            </div>
            <div
                className="flex flex-wrap items-start gap-6"
                aria-hidden="true"
            >
                <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-7 rounded-lg border border-[#DBE3E5] bg-white px-4 py-6 md:p-8">
                    <div className="grid gap-3">
                        <Skeleton className={`h-7 w-2/3 max-w-xs ${block}`} />
                        <Skeleton className={`h-4 w-full max-w-md ${block}`} />
                    </div>
                    {[0, 1, 2].map((index) => (
                        <div className="grid gap-3" key={index}>
                            <Skeleton className={`h-5 w-28 ${block}`} />
                            <Skeleton className={`h-[76px] w-full ${block}`} />
                        </div>
                    ))}
                    <div className="flex justify-between gap-4 border-t border-[#E7ECEC] pt-6">
                        <Skeleton className={`h-14 w-28 ${block}`} />
                        <Skeleton className={`h-14 w-40 ${block}`} />
                    </div>
                </div>
                <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-4 max-md:hidden">
                    <Skeleton className={`h-[420px] w-full ${block}`} />
                    <Skeleton className={`h-56 w-full ${block}`} />
                </div>
            </div>
        </div>
    );
}
