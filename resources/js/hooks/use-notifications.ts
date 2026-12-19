import { useEchoNotification } from '@laravel/echo-react';
import { router, useHttp, usePage } from '@inertiajs/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
    index as notificationsIndex,
    read as notificationRead,
    readAll as notificationsReadAll,
} from '@/routes/notifications';

export type NotificationTone =
    | 'amber'
    | 'teal'
    | 'blue'
    | 'red'
    | 'navy'
    | 'green';

export type BellNotification = {
    id: string;
    icon: string;
    tone: NotificationTone;
    title: string;
    body: string;
    url: string | null;
    read: boolean;
    created_at: string;
};

export type NotificationFilter = 'all' | 'unread';

type PageResponse = {
    data: BellNotification[];
    next_cursor: string | null;
    unread: number;
};

/** What a notification's toArray() stored, as Reverb delivers it. */
type LivePayload = Omit<BellNotification, 'read' | 'created_at'>;

/**
 * The bell's state. The count comes with every page; the list loads when the
 * panel first opens, then "See more" fetches the next page. New notifications
 * arrive over Reverb and go to the top straight away.
 */
export function useNotifications(userId: number) {
    const { props } = usePage();
    const { submit } = useHttp();
    const [unread, setUnread] = useState(props.unreadNotifications ?? 0);
    const [items, setItems] = useState<BellNotification[]>([]);
    const [filter, setFilter] = useState<NotificationFilter>('all');
    const [nextCursor, setNextCursor] = useState<string | null>(null);
    const [loaded, setLoaded] = useState(false);
    const [loading, setLoading] = useState(false);
    const [failed, setFailed] = useState(false);
    const request = useRef(0);
    // Read inside the Reverb listener, which is bound once.
    const loadedRef = useRef(false);

    // A full page visit brings a fresh count from the server.
    useEffect(() => {
        setUnread(props.unreadNotifications ?? 0);
    }, [props.unreadNotifications]);

    const load = useCallback(
        async (nextFilter: NotificationFilter, cursor: string | null) => {
            const ticket = ++request.current;
            setLoading(true);
            setFailed(false);

            try {
                const page = (await submit(
                    notificationsIndex({
                        query: {
                            filter: nextFilter,
                            ...(cursor ? { cursor } : {}),
                        },
                    }),
                )) as PageResponse;

                // A tab switch while this was loading makes it stale.
                if (ticket !== request.current) {
                    return;
                }

                setItems((current) =>
                    cursor ? [...current, ...page.data] : page.data,
                );
                setNextCursor(page.next_cursor);
                setUnread(page.unread);
                setLoaded(true);
                loadedRef.current = true;
            } catch {
                if (ticket === request.current) {
                    setFailed(true);
                }
            } finally {
                if (ticket === request.current) {
                    setLoading(false);
                }
            }
        },
        [submit],
    );

    const open = useCallback(() => {
        if (!loaded && !loading) {
            void load(filter, null);
        }
    }, [filter, load, loaded, loading]);

    const changeFilter = useCallback(
        (next: NotificationFilter) => {
            setFilter(next);
            setItems([]);
            setNextCursor(null);
            void load(next, null);
        },
        [load],
    );

    const seeMore = useCallback(() => {
        if (nextCursor && !loading) {
            void load(filter, nextCursor);
        }
    }, [filter, load, loading, nextCursor]);

    const markAllRead = useCallback(async () => {
        setItems((current) =>
            filter === 'unread'
                ? []
                : current.map((item) => ({ ...item, read: true })),
        );
        setUnread(0);
        await submit(notificationsReadAll()).catch(() => undefined);
    }, [filter, submit]);

    /** Marks the row read, then opens what it points to. */
    const openItem = useCallback(
        async (item: BellNotification) => {
            if (!item.read) {
                setItems((current) =>
                    current.map((row) =>
                        row.id === item.id ? { ...row, read: true } : row,
                    ),
                );
                setUnread((count) => Math.max(0, count - 1));
                await submit(notificationRead(item.id)).catch(() => undefined);
            }

            if (item.url) {
                router.visit(item.url);
            }
        },
        [submit],
    );

    useEchoNotification<LivePayload>(`App.Models.User.${userId}`, (payload) => {
        setUnread((count) => count + 1);
        setItems((current) =>
            loadedRef.current
                ? [
                      {
                          id: payload.id,
                          icon: payload.icon,
                          tone: payload.tone,
                          title: payload.title,
                          body: payload.body,
                          url: payload.url,
                          read: false,
                          created_at: new Date().toISOString(),
                      },
                      ...current,
                  ]
                : current,
        );
    });

    return {
        unread,
        items,
        filter,
        loaded,
        loading,
        failed,
        hasMore: nextCursor !== null,
        open,
        changeFilter,
        seeMore,
        markAllRead,
        openItem,
        retry: () => load(filter, null),
    };
}
