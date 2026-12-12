import { toast } from 'sonner';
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
