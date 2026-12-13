/** "1 day", "3 days". */
export function plural(count: number, noun: string): string {
    return `${count} ${count === 1 ? noun : `${noun}s`}`;
}

/** 63 → "5 years 3 months", 12 → "1 year", 4 → "4 months". */
export function formatMonths(total: number): string {
    const years = Math.floor(total / 12);
    const months = total % 12;

    if (years === 0) {
        return plural(months, 'month');
    }

    return months === 0
        ? plural(years, 'year')
        : `${plural(years, 'year')} ${plural(months, 'month')}`;
}

/** "Salinlahi Global" → "salinlahi-global". */
export function kebab(value: string): string {
    return value
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
}

/** Live slug typing: lowercase, single hyphens, a trailing hyphen allowed until the next word. */
export function slugInput(value: string): string {
    return value
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+/, '');
}

/** The format the public `agency/{slug}` route serves. */
export function isSlug(value: string): boolean {
    return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
}

/** A loose check for a typed web address, scheme optional. */
export function looksLikeUrl(value: string): boolean {
    const trimmed = value.trim();

    return trimmed !== '' && !/\s/.test(trimmed) && trimmed.includes('.');
}

/** Adds `https://` when the address has no scheme. */
export function withScheme(value: string): string {
    const trimmed = value.trim();

    return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}
