/**
 * Radix dialogs, sheets and menus lock page scrolling by hiding the
 * scrollbar. app.css keeps the scrollbar visible instead (no empty strip),
 * so this holds the page still: while one is open, any scroll of the page
 * behind it (keys, scrollbar drag, focus jumps) is undone.
 */
export function holdPageWhileLocked(): void {
    let lockedAt: number | null = null;

    new MutationObserver(() => {
        lockedAt = document.body.hasAttribute('data-scroll-locked')
            ? window.scrollY
            : null;
    }).observe(document.body, {
        attributes: true,
        attributeFilter: ['data-scroll-locked'],
    });

    window.addEventListener(
        'scroll',
        () => {
            if (lockedAt !== null && window.scrollY !== lockedAt) {
                window.scrollTo({ top: lockedAt, behavior: 'instant' });
            }
        },
        { passive: true },
    );
}
