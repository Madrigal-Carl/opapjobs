import { forwardRef, type ReactNode } from 'react';
import {
    Archive,
    ArchiveRestore,
    ChevronDown,
    ChevronRight,
    ChevronUp,
    Pencil,
    Search,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

/**
 * Shared row furniture for the master/detail panes (Categories, Fields).
 *
 * Every row supports the three things a small lookup needs and nothing
 * more: rename inline and archive/restore. Split out here so the two screens cannot drift apart
 * on wording or on which verbs they offer.
 */

/** Inline "add a row" strip pinned to the top of a pane. */
export const InlineAddRow = forwardRef<
    HTMLInputElement,
    {
        label: string;
        value: string;
        error: string | null;
        saving?: boolean;
        onChange: (value: string) => void;
        onSave: () => void;
        onCancel: () => void;
    }
>(function InlineAddRow(
    { label, value, error, saving = false, onChange, onSave, onCancel },
    ref,
) {
    return (
        <div
            data-testid="inline-add-row"
            className="rounded-lg border border-[var(--teal)] bg-[var(--teal-light)]/40 p-2.5"
        >
            <Label
                htmlFor="inline-add-input"
                className="mb-1.5 block text-[15px] font-semibold text-[#17334B]"
            >
                {label}
            </Label>
            <Input
                ref={ref}
                id="inline-add-input"
                value={value}
                maxLength={255}
                aria-invalid={error !== null}
                aria-describedby={error ? 'inline-add-error' : undefined}
                placeholder={label}
                onChange={(event) => onChange(event.target.value)}
                onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                        event.preventDefault();
                        onSave();
                    }
                    if (event.key === 'Escape') {
                        event.preventDefault();
                        onCancel();
                    }
                }}
                data-testid="inline-add-input"
            />
            {error && (
                <p
                    id="inline-add-error"
                    role="alert"
                    className="mt-1.5 text-[15px] font-medium text-[var(--danger)]"
                >
                    {error}
                </p>
            )}
            <div className="mt-2 flex items-center justify-end gap-2">
                <Button
                    type="button"
                    variant="ghost"
                    size="md"
                    disabled={saving}
                    onClick={onCancel}
                    data-testid="inline-add-cancel"
                >
                    Cancel
                </Button>
                <Button
                    type="button"
                    variant="primary"
                    size="md"
                    disabled={saving}
                    onClick={onSave}
                    data-testid="inline-add-save"
                >
                    {saving ? 'Adding…' : 'Add'}
                </Button>
            </div>
        </div>
    );
});

/** Collapsed "Archived (n)" strip at the foot of a pane. */
export function ArchivedSection({
    count,
    open,
    onToggle,
    children,
}: {
    count: number;
    open: boolean;
    onToggle: () => void;
    children: ReactNode;
}) {
    return (
        <div className="border-t border-[#E3E9EC]">
            <button
                type="button"
                onClick={onToggle}
                aria-expanded={open}
                data-testid="archived-toggle"
                className="flex min-h-14 w-full cursor-pointer items-center gap-3 bg-[#F8FAFB] px-4 text-left text-[15px]! text-[#5D7180] hover:text-[#102A43] focus-visible:ring-2 focus-visible:ring-[var(--teal)]/40 focus-visible:outline-none"
            >
                <Archive
                    className="size-4"
                    strokeWidth={1.8}
                    aria-hidden="true"
                />
                Archived ({count})
                {open ? (
                    <ChevronUp
                        className="ml-auto size-4 text-[#9AA8B3]"
                        aria-hidden="true"
                    />
                ) : (
                    <ChevronDown
                        className="ml-auto size-4 text-[#9AA8B3]"
                        aria-hidden="true"
                    />
                )}
            </button>
            {open && (
                <div className="border-t border-[#E3E9EC] px-2 py-2">
                    {children}
                </div>
            )}
        </div>
    );
}

/** An archived row: dimmed, with Restore as its only action. */
export function ArchivedRow({
    name,
    usage,
    error,
    saving = false,
    onRestore,
}: {
    name: string;
    usage: number;
    /** Why the last restore was refused. */
    error?: string | null;
    saving?: boolean;
    onRestore: () => void;
}) {
    return (
        <li
            data-testid="archived-row"
            className="flex flex-wrap items-center gap-x-3 rounded-md px-2 py-1.5"
        >
            <Archive
                className="size-4 shrink-0 text-[var(--slate)]"
                aria-hidden="true"
            />
            <span className="min-w-0 flex-1 text-[15px] break-words text-[#5D7180]">
                {name}
            </span>
            {usage > 0 && (
                <span className="shrink-0 text-sm text-[var(--slate)]">
                    {usage} job {usage === 1 ? 'post' : 'posts'}
                </span>
            )}
            <Button
                type="button"
                variant="ghost"
                size="md"
                disabled={saving}
                onClick={onRestore}
                data-testid="archived-restore"
            >
                <ArchiveRestore className="size-4" aria-hidden="true" />
                Restore
            </Button>
            {error && (
                <p
                    role="alert"
                    className="w-full pb-1.5 text-[15px] font-medium text-[var(--danger)]"
                >
                    {error}
                </p>
            )}
        </li>
    );
}

type RenameableRowProps = {
    name: string;
    /** Human-readable context shown in the menu, e.g. a parent name. */
    editing: boolean;
    editName: string;
    editError: string | null;
    saving?: boolean;
    onStartEdit: () => void;
    onEditChange: (value: string) => void;
    onCommitEdit: () => void;
    onCancelEdit: () => void;
    /**
     * Master/detail rows use the body to *select* rather than rename:
     * clicking the middle of a row has to open that row's detail pane, so
     * rename moves to the `…` menu where it already lives. Omit it and the
     * body stays a rename trigger, which is what the subcategory and
     * Fields rows want — they have no pane to open.
     */
    onActivate?: () => void;
    /** Marks the row as the one the body has activated. */
    active?: boolean;
    activateTestId?: string;
};

/**
 * The editable half of a row. When not editing it shows plain text that
 * reads as a button; when editing it swaps to an input wired for Enter and
 * Escape, and surfaces the uniqueness message inline.
 */
export function RenameableBody({
    name,
    editing,
    editName,
    editError,
    saving = false,
    onStartEdit,
    onEditChange,
    onCommitEdit,
    onCancelEdit,
    onActivate,
    active,
    activateTestId,
}: RenameableRowProps) {
    if (editing) {
        return (
            <div className="min-w-0 flex-1 py-2" data-testid="row-rename">
                <Input
                    placeholder="Enter a name"
                    autoFocus
                    value={editName}
                    maxLength={255}
                    aria-invalid={editError !== null}
                    aria-label="Name"
                    aria-describedby={
                        editError ? 'row-rename-error' : undefined
                    }
                    onChange={(event) => onEditChange(event.target.value)}
                    onKeyDown={(event) => {
                        if (event.key === 'Enter') {
                            event.preventDefault();
                            onCommitEdit();
                        }
                        if (event.key === 'Escape') {
                            event.preventDefault();
                            onCancelEdit();
                        }
                    }}
                    data-testid="row-rename-input"
                    className="h-11 text-[15px]!"
                />
                {editError && (
                    <p
                        id="row-rename-error"
                        role="alert"
                        className="mt-1 text-[15px] font-medium text-[var(--danger)]"
                    >
                        {editError}
                    </p>
                )}
                <div className="mt-2 flex justify-end gap-2">
                    <Button
                        type="button"
                        variant="ghost"
                        size="md"
                        disabled={saving}
                        onClick={onCancelEdit}
                        data-testid="row-rename-cancel"
                    >
                        Cancel
                    </Button>
                    <Button
                        type="button"
                        variant="primary"
                        size="md"
                        disabled={saving}
                        onClick={onCommitEdit}
                        data-testid="row-rename-save"
                    >
                        {saving ? 'Saving…' : 'Save'}
                    </Button>
                </div>
            </div>
        );
    }

    if (onActivate) {
        return (
            <button
                type="button"
                onClick={onActivate}
                data-testid={activateTestId}
                aria-pressed={active}
                className="min-w-0 flex-1 truncate rounded text-left text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-[var(--teal)]/40 focus-visible:outline-none"
            >
                <span
                    className={
                        active
                            ? 'text-[var(--teal-ink)]'
                            : 'text-[var(--navy)] transition-colors group-hover:text-[var(--teal-ink)]'
                    }
                >
                    {name}
                </span>
                <ChevronRight
                    className={cn(
                        'ml-1 inline size-3 text-[var(--slate)] transition-opacity motion-reduce:transition-none',
                        active
                            ? 'opacity-100'
                            : 'opacity-0 group-hover:opacity-100',
                    )}
                    aria-hidden="true"
                />
            </button>
        );
    }

    return (
        <button
            type="button"
            onClick={onStartEdit}
            data-testid="row-rename-trigger"
            className="min-h-11 min-w-0 flex-1 cursor-pointer rounded text-left text-[15px]! break-words text-[#17334B] transition-colors hover:text-[var(--teal-ink)] focus-visible:ring-2 focus-visible:ring-[var(--teal)]/40 focus-visible:outline-none"
        >
            {name}
        </button>
    );
}

/** Rename and archive icon buttons at the end of a row. */
export function RowActions({
    name,
    onRename,
    onArchive,
}: {
    name: string;
    onRename: () => void;
    onArchive: () => void;
}) {
    const buttonClass =
        'flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-md text-[#5D7180] hover:bg-[#EEF2F4] hover:text-[#102A43] focus-visible:ring-2 focus-visible:ring-[var(--teal)]/40 focus-visible:outline-none';

    return (
        <>
            <button
                type="button"
                aria-label={`Rename ${name}`}
                title="Rename"
                onClick={onRename}
                className={buttonClass}
                data-testid="row-rename"
            >
                <Pencil className="size-[15px]" aria-hidden="true" />
            </button>
            <button
                type="button"
                aria-label={`Archive ${name}`}
                title="Archive"
                onClick={onArchive}
                className={buttonClass}
                data-testid="row-archive"
            >
                <Archive
                    className="size-[15px]"
                    strokeWidth={1.8}
                    aria-hidden="true"
                />
            </button>
        </>
    );
}

/** Search input sized for a pane header. */
export function SearchBox({
    value,
    onChange,
    label,
}: {
    value: string;
    onChange: (value: string) => void;
    label: string;
}) {
    return (
        <label className="flex h-11 min-w-0 flex-1 items-center gap-2 rounded-md border border-[#DBE3E5] px-3 focus-within:border-[#379F9A]">
            <Search
                className="size-4 shrink-0 text-[#5D7180]"
                strokeWidth={2}
                aria-hidden="true"
            />
            <input
                type="search"
                value={value}
                aria-label={label}
                placeholder={label}
                onChange={(event) => onChange(event.target.value)}
                data-testid="search-box"
                className="min-w-0 flex-1 border-0 bg-transparent text-[15px]! text-[#17334B] outline-none"
            />
        </label>
    );
}

/** Plain usage count, e.g. "2 posts", so archive impact is visible. */
export function UsageCount({ count, noun }: { count: number; noun: string }) {
    return (
        <span className="ml-auto shrink-0 text-sm whitespace-nowrap text-[#5D7180]">
            {count} {noun}
            {count === 1 ? '' : 's'}
        </span>
    );
}
