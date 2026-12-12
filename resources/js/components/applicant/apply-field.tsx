import {
    ChevronRight,
    CircleAlert,
    FileCheck,
    Trash2,
    Upload,
} from 'lucide-react';
import type { DragEvent, ReactNode } from 'react';

/** "Required" until the item is filled in, then "Added". */
export function ApplyPill({ done = false }: { done?: boolean }) {
    return (
        <span
            className={`shrink-0 rounded-full px-3 py-[5px] text-[13px] font-bold ${done ? 'bg-[#D9EEEB] text-[#1F6F66]' : 'bg-[#FDF5E3] text-[#A86A0C]'}`}
        >
            {done ? 'Added' : 'Required'}
        </span>
    );
}

/** Explains why a field cannot be left as it is. */
export function ApplyError({
    id,
    children,
}: {
    id?: string;
    children: ReactNode;
}) {
    return (
        <p
            id={id}
            role="alert"
            className="m-0 flex items-center gap-2 text-[15px] font-bold text-[#C4373C]"
        >
            <CircleAlert size={18} strokeWidth={2.2} aria-hidden="true" />
            {children}
        </p>
    );
}

/** Lists everything still blocking Continue, each linked to its field. */
export function ApplyFixList({
    problems,
}: {
    problems: { id: string; label: string }[];
}) {
    return (
        <div
            role="alert"
            aria-label="Complete these required fields"
            className="flex flex-col gap-2 rounded-lg bg-[#FCEDEC] px-5 py-[18px]"
            data-testid="list-apply-blocked"
        >
            <p className="m-0 flex items-center gap-2.5 font-bold text-[#8F2A2E]">
                <CircleAlert size={20} strokeWidth={2.2} aria-hidden="true" />
                Fix {problems.length} item{problems.length === 1 ? '' : 's'}
            </p>
            {problems.map((problem) => (
                <a
                    key={problem.id}
                    href={`#${problem.id}`}
                    className="inline-flex min-h-11 items-center gap-1 self-start pl-[30px] font-bold text-[#8F2A2E] no-underline hover:text-[#102A43]"
                    data-testid={`link-apply-error-${problem.id}`}
                    onClick={(event) => {
                        event.preventDefault();
                        focusApplyField(problem.id);
                    }}
                >
                    {problem.label}
                    <ChevronRight
                        size={18}
                        strokeWidth={2.4}
                        aria-hidden="true"
                    />
                </a>
            ))}
        </div>
    );
}

/** Outlined navy button used inside the drop areas. */
export const chooseFileButtonClass =
    'h-12 rounded-lg border-2 border-[#183B56] bg-white px-5 text-base! font-bold! text-[#183B56] hover:bg-[#F3F7F5]';

/**
 * The dashed drop area. Called as a function, not rendered as a component,
 * so its handlers stay on the element callers and tests look up.
 */
export function dropArea({
    title,
    hint,
    dragging,
    invalid = false,
    onBrowse,
    browseTestId,
    large = false,
}: {
    title: string;
    hint?: string;
    dragging: boolean;
    invalid?: boolean;
    onBrowse: () => void;
    browseTestId?: string;
    /** The resume's drop area is a little roomier than the others. */
    large?: boolean;
}) {
    return (
        <div
            className={`flex flex-col items-center gap-2.5 rounded-lg border-2 border-dashed px-5 text-center ${large ? 'py-7' : 'py-6'} ${dragging ? 'border-[#379F9A] bg-[#EAF5F3]' : invalid ? 'border-[#C4373C] bg-[#F8FBFA]' : 'border-[#9FC9C5] bg-[#F8FBFA]'}`}
        >
            <Upload
                size={large ? 32 : 30}
                className="text-[#379F9A]"
                aria-hidden="true"
            />
            <b className="text-[17px] text-[#102A43]">{title}</b>
            <button
                type="button"
                className={chooseFileButtonClass}
                onClick={onBrowse}
                data-testid={browseTestId}
            >
                Choose file
            </button>
            {hint && <span className="text-sm text-[#5D7180]">{hint}</span>}
        </div>
    );
}

/** Handlers that make an element accept a dropped file. */
export function dropHandlers(
    setDragging: (dragging: boolean) => void,
    onFile: (file?: File) => void,
) {
    return {
        onDragOver: (event: DragEvent<HTMLElement>) => {
            event.preventDefault();
            setDragging(true);
        },
        onDragLeave: (event: DragEvent<HTMLElement>) => {
            if (
                !event.currentTarget.contains(
                    event.relatedTarget as Node | null,
                )
            ) {
                setDragging(false);
            }
        },
        onDrop: (event: DragEvent<HTMLElement>) => {
            event.preventDefault();
            onFile(event.dataTransfer.files[0]);
        },
    };
}

/** A chosen file: name, a filled bar, its size and a remove button. */
export function attachedFile({
    name,
    size,
    removeLabel,
    removeTestId,
    onRemove,
    version = 0,
}: {
    name: string;
    size: string;
    removeLabel: string;
    removeTestId?: string;
    onRemove: () => void;
    /** Changes on every accepted file, so the bar fills again for a same-name replacement. */
    version?: number;
}) {
    return (
        <div
            key={version}
            className="apply-upload-file box-border flex min-h-[76px] items-center gap-3.5 rounded-lg border border-[#C9D3D6] bg-white py-3.5 pr-2 pl-[18px]"
        >
            <span
                aria-hidden="true"
                className="grid size-11 shrink-0 place-items-center rounded-lg bg-[#D9EEEB] text-[#1F6F66]"
            >
                <FileCheck size={22} />
            </span>
            <span
                className="flex min-w-0 flex-1 flex-col gap-1.5"
                role="status"
            >
                <b className="truncate text-[#102A43]">{name}</b>
                <span
                    aria-hidden="true"
                    className="h-1.5 overflow-hidden rounded-full bg-[#E7ECEC]"
                >
                    <span className="apply-upload-bar block h-full rounded-full bg-[#379F9A]" />
                </span>
                <span className="text-sm font-bold text-[#1F6F66]">
                    {size ? `${size} · ` : ''}Ready
                </span>
            </span>
            <button
                type="button"
                aria-label={removeLabel}
                className="inline-flex size-12 shrink-0 items-center justify-center rounded-lg text-[#5D7180] hover:bg-[#F3F7F5] hover:text-[#C4373C]"
                onClick={onRemove}
                data-testid={removeTestId}
            >
                <Trash2 size={22} aria-hidden="true" />
            </button>
        </div>
    );
}

/** A selectable file card, used for the resume and for profile PDFs. */
export function fileOption({
    name,
    meta,
    checked,
    invalid = false,
    icon,
    radioName,
    onSelect,
    testId,
    describedBy,
}: {
    name: string;
    meta: string;
    checked: boolean;
    invalid?: boolean;
    icon: ReactNode;
    radioName: string;
    onSelect: () => void;
    testId?: string;
    describedBy?: string;
}) {
    return (
        <label
            key={testId ?? name}
            className={`box-border flex min-h-[76px] cursor-pointer items-center gap-3.5 rounded-lg px-[18px] py-3.5 ${invalid ? 'border-2 border-[#C4373C]' : checked ? 'border-2 border-[#379F9A] bg-[#F3F7F5]' : 'border border-[#C9D3D6] bg-white hover:border-[#9FC9C5]'}`}
        >
            <input
                type="radio"
                name={radioName}
                checked={checked}
                aria-invalid={invalid || undefined}
                aria-describedby={describedBy}
                onChange={onSelect}
                className="m-0 size-[22px] shrink-0 accent-[#1F6F66]"
                data-testid={testId}
            />
            {icon}
            <span className="flex min-w-0 flex-1 flex-col">
                <b className="truncate text-[#102A43]">{name}</b>
                <span className="text-sm text-[#5D7180]">{meta}</span>
            </span>
        </label>
    );
}

export function focusApplyField(id: string): void {
    const field = document.getElementById(id);
    const control = field?.matches('input, textarea, select, button')
        ? field
        : field?.querySelector<HTMLElement>('input, textarea, select, button');

    (control ?? field)?.focus({ preventScroll: true });
    (control ?? field)?.scrollIntoView({
        block: 'center',
        behavior: 'instant',
    });
}
