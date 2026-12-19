import {
    Bell,
    Bookmark,
    Building2,
    CalendarDays,
    ChevronDown,
    CircleCheck,
    Clock,
    Eye,
    Inbox,
    ShieldAlert,
    Star,
    UserPlus,
    UserX,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { useNotifications } from '@/hooks/use-notifications';
import type {
    BellNotification,
    NotificationTone,
} from '@/hooks/use-notifications';
import { timeAgo } from '@/lib/format';
import { cn } from '@/lib/utils';

const ICONS: Record<string, LucideIcon> = {
    bell: Bell,
    bookmark: Bookmark,
    building: Building2,
    calendar: CalendarDays,
    check: CircleCheck,
    clock: Clock,
    eye: Eye,
    inbox: Inbox,
    shield: ShieldAlert,
    star: Star,
    userPlus: UserPlus,
    userX: UserX,
};

const TONES: Record<NotificationTone, string> = {
    amber: 'bg-[#FDF3DC] text-[#8A5A00]',
    teal: 'bg-[#E6F4F2] text-[#1F6F66]',
    blue: 'bg-[#E5EDFB] text-[#2556B0]',
    red: 'bg-[#FDECEA] text-[#B42318]',
    navy: 'bg-[#E8EEF3] text-[#183B56]',
    green: 'bg-[#E2F3EA] text-[#1F7A4D]',
};

type Props = {
    userId: number;
    /** `site` sits on the navy public header; `dashboard` on the white top bar. */
    variant: 'site' | 'dashboard';
};

/** The notifications bell and its panel. The count updates live. */
export function NotificationBell({ userId, variant }: Props) {
    const bell = useNotifications(userId);
    const [isOpen, setIsOpen] = useState(false);
    const wrapRef = useRef<HTMLDivElement>(null);
    const buttonRef = useRef<HTMLButtonElement>(null);
    const panelId = useId();

    useEffect(() => {
        if (!isOpen) {
            return;
        }

        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                setIsOpen(false);
                buttonRef.current?.focus();
            }
        };
        const onPointerDown = (event: PointerEvent) => {
            if (
                event.target instanceof Node &&
                !wrapRef.current?.contains(event.target)
            ) {
                setIsOpen(false);
            }
        };

        window.addEventListener('keydown', onKeyDown);
        document.addEventListener('pointerdown', onPointerDown);

        return () => {
            window.removeEventListener('keydown', onKeyDown);
            document.removeEventListener('pointerdown', onPointerDown);
        };
    }, [isOpen]);

    const toggle = () => {
        if (!isOpen) {
            bell.open();
        }

        setIsOpen(!isOpen);
    };

    const count = bell.unread > 99 ? '99+' : String(bell.unread);
    const label =
        bell.unread > 0
            ? `Notifications, ${bell.unread} unread`
            : 'Notifications';

    return (
        <div ref={wrapRef} className="relative">
            <button
                ref={buttonRef}
                type="button"
                onClick={toggle}
                aria-label={label}
                aria-expanded={isOpen}
                aria-controls={panelId}
                data-testid="button-notifications"
                className={cn(
                    'relative inline-flex size-11 items-center justify-center rounded-full transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#379F9A]',
                    variant === 'site'
                        ? 'text-white hover:bg-white/10'
                        : 'text-[#3E5466] hover:bg-[#EEF2F4]',
                    isOpen &&
                        (variant === 'site' ? 'bg-white/10' : 'bg-[#EEF2F4]'),
                )}
            >
                <Bell size={22} aria-hidden="true" />
                {bell.unread > 0 && (
                    <span
                        aria-hidden="true"
                        className={cn(
                            'absolute top-1 right-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full border-2 bg-[#F3B344] px-1 text-[11px] font-bold text-[#102A43]',
                            variant === 'site'
                                ? 'border-[#102A43]'
                                : 'border-white',
                        )}
                    >
                        {count}
                    </span>
                )}
            </button>

            {isOpen && (
                <NotificationPanel
                    id={panelId}
                    bell={bell}
                    onNavigate={() => setIsOpen(false)}
                />
            )}
        </div>
    );
}

function NotificationPanel({
    id,
    bell,
    onNavigate,
}: {
    id: string;
    bell: ReturnType<typeof useNotifications>;
    onNavigate: () => void;
}) {
    const isEmpty = bell.loaded && bell.items.length === 0;
    const showSkeleton = bell.loading && bell.items.length === 0;

    return (
        <section
            id={id}
            role="dialog"
            aria-label="Notifications"
            className="fixed inset-x-2 top-[78px] z-50 flex max-h-[calc(100dvh-80px)] flex-col overflow-hidden rounded-xl border border-[#DBE3E5] bg-white text-[15px] leading-[1.45] text-[#17334B] shadow-[0_16px_48px_rgba(16,42,67,.22)] sm:absolute sm:inset-x-auto sm:top-[calc(100%+8px)] sm:right-0 sm:max-h-[min(640px,calc(100dvh-96px))] sm:w-[400px]"
        >
            <div className="flex items-center gap-3 py-3 pr-3 pl-5">
                <h2 className="m-0 flex-1 font-['Manrope',sans-serif] text-[19px] font-extrabold tracking-[-0.02em] text-[#102A43]">
                    Notifications
                </h2>
                {bell.unread > 0 && (
                    <button
                        type="button"
                        onClick={() => void bell.markAllRead()}
                        className="min-h-11 rounded-lg px-2.5 text-[15px] font-semibold text-[#1F6F66] hover:bg-[#F4F7F8]"
                    >
                        Mark all as read
                    </button>
                )}
            </div>

            <div
                role="tablist"
                aria-label="Show"
                className="flex gap-1 border-b border-[#DBE3E5] px-3"
            >
                {(['all', 'unread'] as const).map((tab) => {
                    const selected = bell.filter === tab;

                    return (
                        <button
                            key={tab}
                            type="button"
                            role="tab"
                            aria-selected={selected}
                            onClick={() => !selected && bell.changeFilter(tab)}
                            className={cn(
                                'inline-flex h-11 items-center gap-2 px-2.5 text-[15px]',
                                selected
                                    ? 'font-bold text-[#102A43] shadow-[inset_0_-3px_0_#F3B344]'
                                    : 'font-medium text-[#5D7180]',
                            )}
                        >
                            {tab === 'all' ? 'All' : 'Unread'}
                            {tab === 'unread' && bell.unread > 0 && (
                                <span className="inline-flex h-[22px] min-w-[22px] items-center justify-center rounded-full bg-[#F3B344] px-[7px] text-xs font-bold text-[#102A43]">
                                    {bell.unread}
                                </span>
                            )}
                        </button>
                    );
                })}
            </div>

            {bell.failed && bell.items.length === 0 ? (
                <div className="flex flex-col items-center gap-3 px-6 py-10 text-center">
                    <p className="m-0 text-[15px] text-[#3E5466]">
                        Couldn’t load your notifications.
                    </p>
                    <button
                        type="button"
                        onClick={() => void bell.retry()}
                        className="min-h-11 rounded-lg border border-[#C9D3D8] px-4 font-semibold text-[#102A43]"
                    >
                        Try again
                    </button>
                </div>
            ) : isEmpty ? (
                <div className="flex flex-col items-center gap-2.5 px-6 py-12 text-center">
                    <span className="flex size-14 items-center justify-center rounded-full bg-[#E6F4F2] text-[#1F6F66]">
                        <Bell size={26} aria-hidden="true" />
                    </span>
                    <h3 className="m-0 font-['Manrope',sans-serif] text-lg font-bold text-[#102A43]">
                        {bell.filter === 'unread'
                            ? 'Nothing unread'
                            : 'You’re all caught up'}
                    </h3>
                    <p className="m-0 text-[15px] text-[#3E5466]">
                        {bell.filter === 'unread'
                            ? 'You’ve read everything.'
                            : 'New updates will show up here.'}
                    </p>
                </div>
            ) : (
                <>
                    <ul className="m-0 min-h-0 flex-1 list-none overflow-y-auto p-0">
                        {bell.items.map((item) => (
                            <NotificationRow
                                key={item.id}
                                item={item}
                                onOpen={() => {
                                    onNavigate();
                                    void bell.openItem(item);
                                }}
                            />
                        ))}
                        {(showSkeleton || (bell.loading && bell.loaded)) &&
                            [0, 1, 2].map((row) => (
                                <li
                                    key={`skeleton-${row}`}
                                    aria-hidden="true"
                                    className="flex gap-3 border-t border-[#EEF2F4] px-5 py-3.5"
                                >
                                    <span className="size-10 flex-none animate-pulse rounded-full bg-[#E6ECEE] motion-reduce:animate-none" />
                                    <span className="flex flex-1 flex-col gap-2 pt-0.5">
                                        <span className="h-3.5 w-3/4 animate-pulse rounded-md bg-[#E6ECEE] motion-reduce:animate-none" />
                                        <span className="h-3 w-11/12 animate-pulse rounded-md bg-[#E6ECEE] motion-reduce:animate-none" />
                                        <span className="h-2.5 w-[72px] animate-pulse rounded-md bg-[#E6ECEE] motion-reduce:animate-none" />
                                    </span>
                                </li>
                            ))}
                    </ul>
                    <div role="status" className="sr-only">
                        {bell.loading ? 'Loading more notifications' : ''}
                    </div>
                    {bell.hasMore ? (
                        <button
                            type="button"
                            onClick={bell.seeMore}
                            aria-disabled={bell.loading}
                            className="flex h-[52px] w-full flex-none items-center justify-center gap-2 border-t border-[#DBE3E5] bg-[#F9FBFB] text-base font-bold text-[#102A43] hover:bg-[#F1F5F6]"
                        >
                            {bell.loading ? 'Loading…' : 'See more'}
                            {!bell.loading && (
                                <ChevronDown size={18} aria-hidden="true" />
                            )}
                        </button>
                    ) : (
                        bell.loaded && (
                            <p className="m-0 flex-none border-t border-[#DBE3E5] bg-[#F9FBFB] px-5 py-4 text-center text-sm text-[#5D7180]">
                                That’s everything from the last 90 days.
                            </p>
                        )
                    )}
                </>
            )}
        </section>
    );
}

function NotificationRow({
    item,
    onOpen,
}: {
    item: BellNotification;
    onOpen: () => void;
}) {
    const Icon = ICONS[item.icon] ?? Bell;

    return (
        <li>
            <button
                type="button"
                onClick={onOpen}
                className={cn(
                    'flex w-full items-start gap-3 border-t border-[#EEF2F4] px-5 py-3.5 text-left hover:bg-[#F4F7F8] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#379F9A]',
                    !item.read && 'bg-[#FFFBF2]',
                )}
            >
                <span
                    aria-hidden="true"
                    className={cn(
                        'flex size-10 flex-none items-center justify-center rounded-full',
                        TONES[item.tone] ?? TONES.navy,
                    )}
                >
                    <Icon size={20} />
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span
                        className={cn(
                            'text-[15px] text-[#102A43]',
                            item.read ? 'font-medium' : 'font-bold',
                        )}
                    >
                        {item.title}
                    </span>
                    {item.body && (
                        <span className="line-clamp-2 text-sm text-[#3E5466]">
                            {item.body}
                        </span>
                    )}
                    <span className="text-[13px] text-[#5D7180]">
                        {timeAgo(item.created_at)}
                    </span>
                </span>
                {!item.read && (
                    <span className="mt-1.5 size-2.5 flex-none rounded-full bg-[#E5A32B]">
                        <span className="sr-only">Unread</span>
                    </span>
                )}
            </button>
        </li>
    );
}
