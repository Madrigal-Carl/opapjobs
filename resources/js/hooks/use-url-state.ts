import { router, usePage } from '@inertiajs/react';
import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * The page's query string as every `useUrlState` call last left it. It is
 * updated synchronously, so two filters changed back to back (a filter and
 * its page reset) never overwrite each other's key.
 */
let params = new URLSearchParams();

/** Reads from Inertia's page URL, which the server render sees too, so SSR and the browser agree. */
function read(pageUrl: string, key: string): string | null {
    params = new URLSearchParams(pageUrl.split('?')[1] ?? '');

    return params.get(key);
}

/**
 * `useState` for a list filter, sort, tab or page that lives in the URL
 * query string, so a reload or a shared link keeps it. Default and empty
 * values are left out of the URL. Pages whose data comes from the server use
 * `useServerTable` instead, which also fetches with the filters.
 *
 * shortcut: values are not checked against the allowed options; a hand-typed
 * bad value simply matches nothing until the filter is reset.
 */
export function useUrlState(
    key: string,
    defaultValue: number,
): readonly [number, (next: number) => void];
export function useUrlState<T extends string = string>(
    key: string,
    defaultValue: NoInfer<T>,
): readonly [T, (next: T) => void];
export function useUrlState<T extends string | number>(
    key: string,
    defaultValue: T,
): readonly [T, (next: T) => void] {
    const pageUrl = usePage().url;
    const [value, setValue] = useState<T>(() => {
        const raw = read(pageUrl, key);

        if (raw === null || raw === '') {
            return defaultValue;
        }

        if (typeof defaultValue === 'number') {
            const number = Number(raw);

            return (Number.isFinite(number) ? number : defaultValue) as T;
        }

        return raw as T;
    });

    const update = useCallback(
        (next: T) => {
            setValue(next);

            const text = String(next);

            if (next === defaultValue || text.trim() === '') {
                params.delete(key);
            } else {
                params.set(key, text);
            }

            const query = params.toString();

            router.replace({
                url: `${window.location.pathname}${query ? `?${query}` : ''}`,
                preserveState: true,
                preserveScroll: true,
            });
        },
        [key, defaultValue],
    );

    return [value, update] as const;
}

/**
 * Back to page 1 when a filter changes, but not on load, so a `?page=` from
 * the URL survives the first render.
 */
export function useResetPageOnChange(
    filters: unknown[],
    setPage: (page: number) => void,
) {
    const key = JSON.stringify(filters);
    const previous = useRef(key);

    useEffect(() => {
        if (key !== previous.current) {
            previous.current = key;
            setPage(1);
        }
    }, [key, setPage]);
}
