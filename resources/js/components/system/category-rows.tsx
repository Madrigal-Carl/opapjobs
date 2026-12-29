import { ChevronRight } from 'lucide-react';
import {
    ArchivedRow,
    ArchivedSection,
    InlineAddRow,
    RenameableBody,
    RowActions,
    SearchBox,
    UsageCount,
} from '@/components/system/inline-list-row';
import { cn } from '@/lib/utils';
import type {
    SystemCategory,
    SystemSubcategory,
} from '@/types/system-category';

/**
 * The two row flavours used by the Categories two-pane view, wired over the
 * shared furniture in `inline-list-row`.
 */

export { ArchivedRow, ArchivedSection, InlineAddRow, SearchBox };

const rowClasses =
    'flex min-h-14 items-center gap-3 border-b border-[#E3E9EC] px-4 text-[15px] text-[#17334B] last:border-b-0';

/** A whole-row button that opens the category's sub-categories. */
export function CategoryRow({
    category,
    selected,
    editing,
    editName,
    editError,
    saving,
    onSelect,
    onStartEdit,
    onEditChange,
    onCommitEdit,
    onCancelEdit,
}: {
    category: SystemCategory;
    selected: boolean;
    editing: boolean;
    editName: string;
    editError: string | null;
    saving: boolean;
    onSelect: () => void;
    onStartEdit: () => void;
    onEditChange: (value: string) => void;
    onCommitEdit: () => void;
    onCancelEdit: () => void;
}) {
    const usage = category.job_posts_count;
    const subcategoryCount = category.subcategories.filter(
        (subcategory) => !subcategory.archived,
    ).length;

    if (editing) {
        return (
            <li
                data-testid={`row-category-${category.id}`}
                className={cn(rowClasses, 'py-2')}
            >
                <RenameableBody
                    name={category.name}
                    editing
                    editName={editName}
                    editError={editError}
                    saving={saving}
                    onStartEdit={onStartEdit}
                    onEditChange={onEditChange}
                    onCommitEdit={onCommitEdit}
                    onCancelEdit={onCancelEdit}
                />
            </li>
        );
    }

    return (
        <li
            data-testid={`row-category-${category.id}`}
            className="border-b border-[#E3E9EC] last:border-b-0"
        >
            <button
                type="button"
                onClick={onSelect}
                aria-current={selected ? 'true' : undefined}
                data-testid="category-select"
                className={cn(
                    'flex min-h-14 w-full cursor-pointer items-center gap-3 px-4 text-left text-[15px]! text-[#17334B] hover:bg-[#F8FAFB] focus-visible:ring-2 focus-visible:ring-[var(--teal)]/40 focus-visible:outline-none focus-visible:ring-inset',
                    selected &&
                        'bg-[#E6F4F2] font-semibold! shadow-[inset_3px_0_0_#379F9A] hover:bg-[#E6F4F2]',
                )}
            >
                <span className="min-w-0 flex-1 py-2 break-words">
                    {category.name}
                </span>
                <span
                    className="shrink-0 text-sm font-normal whitespace-nowrap text-[#5D7180]"
                    data-testid="category-sub-count"
                >
                    {subcategoryCount} {subcategoryCount === 1 ? 'sub' : 'subs'}{' '}
                    · {usage} {usage === 1 ? 'post' : 'posts'}
                </span>
                <ChevronRight
                    className={cn(
                        'size-4 shrink-0',
                        selected ? 'text-[#1F6F66]' : 'text-[#9AA8B3]',
                    )}
                    strokeWidth={2}
                    aria-hidden="true"
                />
            </button>
        </li>
    );
}

export function SubcategoryRow({
    subcategory,
    editing,
    editName,
    editError,
    saving,
    onStartEdit,
    onEditChange,
    onCommitEdit,
    onCancelEdit,
    onArchive,
}: {
    subcategory: SystemSubcategory;
    editing: boolean;
    editName: string;
    editError: string | null;
    saving: boolean;
    onStartEdit: () => void;
    onEditChange: (value: string) => void;
    onCommitEdit: () => void;
    onCancelEdit: () => void;
    onArchive: () => void;
}) {
    return (
        <li
            data-testid={`row-subcategory-${subcategory.id}`}
            className={rowClasses}
        >
            <RenameableBody
                name={subcategory.name}
                editing={editing}
                editName={editName}
                editError={editError}
                saving={saving}
                onStartEdit={onStartEdit}
                onEditChange={onEditChange}
                onCommitEdit={onCommitEdit}
                onCancelEdit={onCancelEdit}
            />

            {!editing && (
                <>
                    <UsageCount
                        count={subcategory.job_posts_count}
                        noun="post"
                    />
                    <RowActions
                        name={subcategory.name}
                        onRename={onStartEdit}
                        onArchive={onArchive}
                    />
                </>
            )}
        </li>
    );
}
