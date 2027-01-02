import { usePage } from '@inertiajs/react';

/**
 * Whether the viewer is agency or OPAP staff. The `redirect.staff` pages send
 * them to the dashboard, so links to those pages are hidden from them.
 */
export function useIsStaff(): boolean {
    return (
        usePage().props.auth.permissions?.includes('access dashboard') ?? false
    );
}
