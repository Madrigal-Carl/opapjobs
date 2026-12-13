import { toast } from 'sonner';
import type { StatusPillTone } from '@/components/dashboard/badges';
import { popAuditEntry, type SystemState } from '@/data/system/store';
import type { JobPostRecord } from '@/data/system/types';
import type { Pathway } from '@/types/agency';

export function pathwayLabel(pathway: Pathway): string {
    return pathway === 'landbased' ? 'Land-based' : 'Sea-based';
}

/** "Construction / Welding", or "Unfiled" when the sub-category is gone. */
export function postCategoryLabel(
    state: SystemState,
    post: JobPostRecord,
): string {
    const subcategory = state.subcategories.find(
        (entry) => entry.id === post.jobSubcategoryId,
    );

    if (!subcategory) {
        return 'Unfiled';
    }

    const category = state.categories.find(
        (entry) => entry.id === subcategory.jobCategoryId,
    );

    return category
        ? `${category.categoryName} / ${subcategory.subcategoryName}`
        : subcategory.subcategoryName;
}

/** Success toast with an Undo that reverts the change and drops its audit entry. */
export function offerUndo(message: string, revert: () => void): void {
    toast.success(message, {
        duration: 6000,
        action: {
            label: 'Undo',
            onClick: () => {
                revert();
                popAuditEntry();
            },
        },
    });
}

export const AUDIT_ACTION_META: Record<
    string,
    { label: string; tone: StatusPillTone }
> = {
    create: { label: 'Added', tone: 'success' },
    update: { label: 'Updated', tone: 'neutral' },
    edit: { label: 'Edited', tone: 'neutral' },
    rename: { label: 'Renamed', tone: 'neutral' },
    move: { label: 'Moved', tone: 'neutral' },
    reorder: { label: 'Reordered', tone: 'neutral' },
    archive: { label: 'Archived', tone: 'warning' },
    restore: { label: 'Restored', tone: 'success' },
    suspend: { label: 'Suspended', tone: 'warning' },
    reactivate: { label: 'Reactivated', tone: 'success' },
    verify: { label: 'Verified', tone: 'teal' },
};

/**
 * Human label for an action. Known verbs read as the console's own past
 * tense; anything a future screen writes is humanised rather than hidden.
 */
export function auditActionLabel(action: string): string {
    const known = AUDIT_ACTION_META[action];

    if (known) {
        return known.label;
    }

    const words = action.replace(/[_-]+/g, ' ').trim();

    if (words === '') {
        return 'Changed';
    }

    return words.charAt(0).toUpperCase() + words.slice(1);
}
