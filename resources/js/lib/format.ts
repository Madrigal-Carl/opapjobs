/** "1 day", "3 days". */
export function plural(count: number, noun: string): string {
    return `${count} ${count === 1 ? noun : `${noun}s`}`;
}

/** "Salinlahi Global" → "salinlahi-global". */
export function kebab(value: string): string {
    return value
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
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
