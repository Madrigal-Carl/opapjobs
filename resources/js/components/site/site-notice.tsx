import { usePage } from '@inertiajs/react';
import { Info, X } from 'lucide-react';
import { useState } from 'react';

/** Closed notices, kept while the browser tab is open. A new notice shows again. */
const closed = new Set<string>();

/** The superadmin's notice about planned work, at the bottom of every page. */
export function SiteNotice() {
    const notice = usePage().props.siteNotice;
    const [, refresh] = useState(0);

    if (!notice || closed.has(notice.until + notice.message)) {
        return null;
    }

    return (
        <aside
            aria-label="Site notice"
            className="fixed inset-x-3 bottom-3 z-40 mx-auto flex max-w-2xl items-center gap-3 rounded-xl border border-[#E5C98A] bg-[#FDF3DC] py-2 pr-2 pl-4 text-[#4A3200] shadow-lg"
            data-testid="site-notice"
        >
            <Info className="size-5 shrink-0" aria-hidden="true" />
            <p className="m-0 min-w-0 flex-1 text-base leading-snug break-words">
                {notice.message}
            </p>
            <button
                type="button"
                onClick={() => {
                    closed.add(notice.until + notice.message);
                    refresh((count) => count + 1);
                }}
                aria-label="Close notice"
                className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-lg hover:bg-[#F6E3B5]"
                data-testid="button-close-notice"
            >
                <X className="size-5" aria-hidden="true" />
            </button>
        </aside>
    );
}
