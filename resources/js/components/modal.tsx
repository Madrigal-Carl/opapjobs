import * as DialogPrimitive from '@radix-ui/react-dialog';
import { Info, X, type LucideIcon } from 'lucide-react';
import type { ComponentProps, CSSProperties, ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Spinner } from '@/components/ui/spinner';
import { getNameInitials } from '@/lib/name-initials';
import { cn } from '@/lib/utils';

export type ModalTone = 'amber' | 'red' | 'teal' | 'navy';

const TONES: Record<ModalTone, string> = {
    amber: 'bg-[#FDF3DC] text-[#8A5A00]',
    red: 'bg-[#FDECEA] text-[#B42318]',
    teal: 'bg-[#E6F4F2] text-[#1F6F66]',
    navy: 'bg-[#E8EEF3] text-[#183B56]',
};

type ModalProps = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    tone: ModalTone;
    icon: LucideIcon;
    title: ReactNode;
    /** One line on what happens; also the dialog's accessible description. */
    description?: ReactNode;
    children?: ReactNode;
    /** Buttons row. Put Cancel first; phones stack it under the main action. */
    footer?: ReactNode;
    /** Desktop width in px, from the design: 480, 520, 540, 560, 600, 640 or 880. */
    width?: number;
    /** Stops Escape, the close button and outside clicks while a request runs. */
    locked?: boolean;
    /** Result layout: big round icon, centred text, no close button. */
    centered?: boolean;
    'data-testid'?: string;
    onCloseAutoFocus?: ComponentProps<
        typeof DialogPrimitive.Content
    >['onCloseAutoFocus'];
    onOpenAutoFocus?: ComponentProps<
        typeof DialogPrimitive.Content
    >['onOpenAutoFocus'];
};

/**
 * The one modal shell every dialog in the app uses: tone icon, title, one
 * line on what happens, a scrolling body and a fixed button row. Centred on
 * larger screens; a bottom sheet with stacked buttons on phones.
 */
export function Modal({
    open,
    onOpenChange,
    tone,
    icon: Icon,
    title,
    description,
    children,
    footer,
    width = 520,
    locked = false,
    centered = false,
    'data-testid': testId,
    onCloseAutoFocus,
    onOpenAutoFocus,
}: ModalProps) {
    return (
        <DialogPrimitive.Root
            open={open}
            onOpenChange={(next) => {
                if (!locked || next) {
                    onOpenChange(next);
                }
            }}
        >
            <DialogPrimitive.Portal>
                <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-[rgba(16,42,67,0.55)] data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0 motion-reduce:animate-none" />
                <DialogPrimitive.Content
                    data-testid={testId}
                    onCloseAutoFocus={onCloseAutoFocus}
                    onOpenAutoFocus={
                        onOpenAutoFocus ??
                        ((event) => {
                            // Start on the dialog itself so screen readers read the title first.
                            event.preventDefault();
                            (
                                event.currentTarget as HTMLElement | null
                            )?.focus();
                        })
                    }
                    tabIndex={-1}
                    style={{ '--modal-w': `${width}px` } as CSSProperties}
                    className={cn(
                        'fixed z-50 flex flex-col overflow-hidden border border-[#DBE3E5] bg-white text-[15px] leading-normal text-[#17334B] shadow-[0_24px_64px_rgba(16,42,67,0.28)] outline-none',
                        'data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0 motion-reduce:animate-none',
                        // Phones: a bottom sheet.
                        'inset-x-0 bottom-0 max-h-[90dvh] rounded-t-[20px] border-b-0',
                        // Larger screens: centred, never taller than the screen.
                        'sm:inset-auto sm:top-1/2 sm:left-1/2 sm:max-h-[calc(100dvh-48px)] sm:w-[min(var(--modal-w),calc(100vw-48px))] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl sm:border-b',
                    )}
                >
                    <div className="flex justify-center pt-2.5 sm:hidden">
                        <span
                            aria-hidden="true"
                            className="h-[5px] w-11 rounded-full bg-[#C9D3D8]"
                        />
                    </div>

                    {centered ? (
                        <div className="flex shrink-0 flex-col items-center gap-3 px-7 pt-8 pb-6 text-center">
                            <div
                                className={cn(
                                    'flex size-16 items-center justify-center rounded-full',
                                    TONES[tone],
                                )}
                            >
                                <Icon
                                    className="size-8"
                                    strokeWidth={2}
                                    aria-hidden="true"
                                />
                            </div>
                            <DialogPrimitive.Title className="m-0 font-serif text-2xl leading-tight font-extrabold tracking-[-0.02em] text-[#102A43]">
                                {title}
                            </DialogPrimitive.Title>
                            <DialogPrimitive.Description className="m-0 max-w-[380px] text-[15px] leading-normal text-[#3E5466]">
                                {description}
                            </DialogPrimitive.Description>
                        </div>
                    ) : (
                        <div className="flex shrink-0 items-start gap-4 px-6 pt-6 pb-5">
                            <div
                                className={cn(
                                    'flex size-12 shrink-0 items-center justify-center rounded-xl',
                                    TONES[tone],
                                )}
                            >
                                <Icon
                                    className="size-6"
                                    strokeWidth={2}
                                    aria-hidden="true"
                                />
                            </div>
                            <div className="min-w-0 flex-1">
                                <DialogPrimitive.Title className="m-0 font-serif text-[22px] leading-tight font-extrabold tracking-[-0.02em] text-[#102A43]">
                                    {title}
                                </DialogPrimitive.Title>
                                {description ? (
                                    <DialogPrimitive.Description className="mt-1.5 text-[15px] leading-normal text-[#3E5466]">
                                        {description}
                                    </DialogPrimitive.Description>
                                ) : (
                                    <DialogPrimitive.Description className="sr-only">
                                        {typeof title === 'string' ? title : ''}
                                    </DialogPrimitive.Description>
                                )}
                            </div>
                            <DialogPrimitive.Close
                                disabled={locked}
                                aria-label="Close"
                                className="-mt-2 -mr-2 ml-auto flex size-11 shrink-0 items-center justify-center rounded-[10px] text-[#3E5466] transition hover:bg-[#EEF2F5] hover:text-[#102A43] focus-visible:ring-2 focus-visible:ring-[var(--teal)]/40 focus-visible:outline-none disabled:opacity-50"
                            >
                                <X className="size-[22px]" aria-hidden="true" />
                            </DialogPrimitive.Close>
                        </div>
                    )}

                    {children !== undefined &&
                        children !== null &&
                        children !== false && (
                            <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-6 pb-6">
                                {children}
                            </div>
                        )}

                    {footer && (
                        <div
                            className={cn(
                                'flex shrink-0 flex-col-reverse gap-3 border-t border-[#E6ECEE] bg-[#F9FBFB] px-6 pt-4 pb-7 sm:flex-row sm:flex-wrap sm:pb-4 [&>*]:w-full sm:[&>*]:w-auto',
                                centered
                                    ? 'sm:justify-center'
                                    : 'sm:justify-end',
                            )}
                        >
                            {footer}
                        </div>
                    )}
                </DialogPrimitive.Content>
            </DialogPrimitive.Portal>
        </DialogPrimitive.Root>
    );
}

/** Cancel / secondary button in a modal footer. */
export function ModalCancel({
    children = 'Cancel',
    className,
    ...props
}: ComponentProps<typeof Button>) {
    return (
        <Button
            type="button"
            variant="secondary"
            size="lg"
            className={cn(
                'border-[#C9D3D8] text-base! font-semibold text-[#102A43]',
                className,
            )}
            {...props}
        >
            {children}
        </Button>
    );
}

/** The main button in a modal footer: amber, or red when something is removed. */
export function ModalAction({
    danger = false,
    busy = false,
    disabled,
    children,
    className,
    ...props
}: ComponentProps<typeof Button> & { danger?: boolean; busy?: boolean }) {
    return (
        <Button
            type="button"
            variant="primary"
            size="lg"
            disabled={busy || disabled}
            aria-busy={busy || undefined}
            className={cn(
                'text-base! font-semibold',
                danger && 'bg-[#B42318] text-white hover:bg-[#9A1D14]',
                className,
            )}
            {...props}
        >
            {busy && <Spinner className="size-4" />}
            {children}
        </Button>
    );
}

/** "What happens" — the consequences of a confirmation, one per row. */
export function ModalConsequences({
    items,
    danger = false,
    amber = false,
    caption = 'What happens',
    marker = 'dot',
}: {
    items: string[];
    danger?: boolean;
    /** Dot colour for non-danger lists; amber for pauses such as hiding. */
    amber?: boolean;
    caption?: string;
    /** 'info' for "Good to know" lists, 'dot' for "What happens". */
    marker?: 'dot' | 'info';
}) {
    return (
        <div>
            {caption && <ModalCaption>{caption}</ModalCaption>}
            <ul className="m-0 list-none overflow-hidden rounded-xl border border-[#E6ECEE] p-0">
                {items.map((item) => (
                    <li
                        key={item}
                        className="flex items-start gap-3 border-t border-[#E6ECEE] px-4 py-3 text-[15px] leading-normal text-[#17334B] first:border-t-0"
                    >
                        {marker === 'info' ? (
                            <Info
                                className={cn(
                                    'mt-0.5 size-[18px] shrink-0',
                                    danger
                                        ? 'text-[#B42318]'
                                        : 'text-[#1F6F66]',
                                )}
                                strokeWidth={2}
                                aria-hidden="true"
                            />
                        ) : (
                            <svg
                                width="18"
                                height="18"
                                viewBox="0 0 24 24"
                                className="mt-0.5 shrink-0"
                                aria-hidden="true"
                            >
                                <circle
                                    cx="12"
                                    cy="12"
                                    r="3"
                                    fill="none"
                                    stroke={
                                        danger
                                            ? '#B42318'
                                            : amber
                                              ? '#8A5308'
                                              : '#1F6F66'
                                    }
                                    strokeWidth="2.4"
                                />
                            </svg>
                        )}
                        <span>{item}</span>
                    </li>
                ))}
            </ul>
        </div>
    );
}

/** Rounded pill for a status or stage inside a modal. */
export function ModalPill({
    tone = 'navy',
    children,
}: {
    tone?: ModalTone;
    children: ReactNode;
}) {
    return (
        <span
            className={cn(
                'inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-[13px] font-semibold whitespace-nowrap',
                TONES[tone],
            )}
        >
            {children}
        </span>
    );
}

/** A list of entries with a date line under each, e.g. stage history. */
export function ModalTimeline({
    caption,
    items,
}: {
    caption: string;
    items: { key: string | number; title: ReactNode; meta: ReactNode }[];
}) {
    return (
        <div>
            <ModalCaption>{caption}</ModalCaption>
            <ul className="m-0 list-none overflow-hidden rounded-xl border border-[#E6ECEE] p-0">
                {items.map((item) => (
                    <li
                        key={item.key}
                        className="border-t border-[#E6ECEE] px-4 py-3 text-[15px] leading-normal text-[#17334B] first:border-t-0"
                    >
                        {item.title}
                        <p className="m-0 text-sm text-[#5D7180]">
                            {item.meta}
                        </p>
                    </li>
                ))}
            </ul>
        </div>
    );
}

/** Small uppercase caption above a block in a modal body. */
export function ModalCaption({ children }: { children: ReactNode }) {
    return (
        <p className="m-0 mb-2 text-[13px] font-bold tracking-[0.06em] text-[#5D7180] uppercase">
            {children}
        </p>
    );
}

/** A titled group of fields, separated from the previous one by a rule. */
export function ModalSection({
    title,
    children,
}: {
    title: string;
    children: ReactNode;
}) {
    return (
        <div className="flex flex-col gap-4 border-t border-[#E6ECEE] pt-5 first:border-t-0 first:pt-0">
            <p className="m-0 font-serif text-base font-bold text-[#102A43]">
                {title}
            </p>
            {children}
        </div>
    );
}

/** Avatar card naming the person (or thing) a modal is about. */
export function ModalPerson({
    name,
    subtitle,
    aside,
    badge,
    large = false,
}: {
    name: string;
    /** Shown right after the name, e.g. a role pill. */
    badge?: ReactNode;
    subtitle?: ReactNode;
    /** Shown at the right end, e.g. a stage pill. */
    aside?: ReactNode;
    /** 56px avatar and an 18px name, for the top of a details modal. */
    large?: boolean;
}) {
    return (
        <div className="flex items-center gap-3 rounded-xl border border-[#E6ECEE] bg-[#F9FBFB] px-4 py-3">
            <span
                aria-hidden="true"
                className={cn(
                    'flex shrink-0 items-center justify-center rounded-full bg-[#183B56] font-serif font-extrabold text-[#F3B344]',
                    large ? 'size-14 text-lg' : 'size-10 text-sm',
                )}
            >
                {getNameInitials(name)}
            </span>
            <div className="min-w-0 flex-1">
                <div
                    className={cn(
                        '[overflow-wrap:anywhere] text-[#102A43]',
                        large
                            ? 'font-serif text-lg font-extrabold'
                            : 'font-bold',
                    )}
                >
                    {name}
                    {badge && (
                        <span className="ml-2 align-middle">{badge}</span>
                    )}
                </div>
                {subtitle && (
                    <p className="m-0 text-sm leading-snug text-[#5D7180]">
                        {subtitle}
                    </p>
                )}
            </div>
            {aside}
        </div>
    );
}

/** Label / value rows in a bordered box, for details modals. */
export function ModalDetails({
    rows,
    labelWidth = 150,
}: {
    rows: { label: string; value: ReactNode }[];
    labelWidth?: number;
}) {
    return (
        <dl
            className="m-0 grid shrink-0 overflow-hidden rounded-xl border border-[#E6ECEE]"
            style={{ gridTemplateColumns: `${labelWidth}px 1fr` }}
        >
            {rows.map((row, index) => (
                <div key={row.label} className="contents">
                    <dt
                        className={cn(
                            'm-0 px-4 py-3 text-[15px] text-[#5D7180]',
                            index > 0 && 'border-t border-[#E6ECEE]',
                        )}
                    >
                        {row.label}
                    </dt>
                    <dd
                        className={cn(
                            'm-0 min-w-0 px-4 py-3 text-[15px] font-medium [overflow-wrap:anywhere] text-[#17334B]',
                            index > 0 && 'border-t border-[#E6ECEE]',
                        )}
                    >
                        {row.value}
                    </dd>
                </div>
            ))}
        </dl>
    );
}

/** Input look inside modals: 48px tall, 16px text, red 2px border when invalid. */
export const modalInputClasses =
    'h-12 rounded-[10px] border-[#C9D3D8] px-3.5 py-0 text-base text-[#17334B] aria-invalid:border-2 aria-invalid:border-[#B42318]';

/** Select trigger look inside modals: same box as inputs, dark placeholder and chevron. */
export const modalSelectClasses = cn(
    modalInputClasses,
    'h-12! w-full bg-white shadow-none data-[placeholder]:text-[#17334B] [&>svg]:size-5! [&>svg]:text-[#3E5466]! [&>svg]:opacity-100!',
);

/** Textarea look inside modals. */
export const modalTextareaClasses =
    'min-h-28 rounded-[10px] border-[#C9D3D8] px-3.5 py-3 text-base leading-normal text-[#17334B] aria-invalid:border-2 aria-invalid:border-[#B42318]';

/** Label, control, then either the hint or (when set) the error in red. */
export function ModalField({
    label,
    htmlFor,
    labelId,
    optional = false,
    hint,
    error,
    children,
}: {
    label: ReactNode;
    htmlFor?: string;
    /** For controls labelled with aria-labelledby instead of htmlFor. */
    labelId?: string;
    optional?: boolean;
    hint?: ReactNode;
    error?: string;
    children: ReactNode;
}) {
    return (
        <div className="flex min-w-0 flex-col gap-2">
            <label
                id={labelId}
                htmlFor={htmlFor}
                className="text-[15px] font-semibold text-[#102A43]"
            >
                {label}
                {optional && (
                    <span className="font-normal text-[#5D7180]">
                        {' '}
                        (optional)
                    </span>
                )}
            </label>
            {children}
            {error ? (
                <p
                    role="alert"
                    className="m-0 flex items-center gap-1.5 text-sm leading-snug text-[#B42318]"
                >
                    <Info className="size-4 shrink-0" aria-hidden="true" />
                    {error}
                </p>
            ) : (
                hint && (
                    <p className="m-0 text-sm leading-snug text-[#5D7180]">
                        {hint}
                    </p>
                )
            )}
        </div>
    );
}

/** One-of-a-few choice shown as a row of buttons, the selected one teal. */
export function ModalChoice<T extends string>({
    options,
    value,
    onChange,
    labelledBy,
    disabled = false,
    buttonClassName,
    'data-testid': testId,
}: {
    options: { value: T; label: string; icon?: LucideIcon }[];
    value: T;
    onChange: (value: T) => void;
    /** Id of the visible label for the group. */
    labelledBy: string;
    /** Shows the current value but blocks changing it. */
    disabled?: boolean;
    buttonClassName?: string;
    'data-testid'?: string;
}) {
    return (
        <div
            role="group"
            aria-labelledby={labelledBy}
            className="flex flex-wrap gap-2"
            data-testid={testId}
        >
            {options.map((option) => {
                const pressed = option.value === value;

                return (
                    <button
                        key={option.value}
                        type="button"
                        aria-pressed={pressed}
                        disabled={disabled}
                        onClick={() => onChange(option.value)}
                        className={cn(
                            'inline-flex h-11 cursor-pointer items-center gap-2 rounded-[10px] bg-white px-4 text-[15px]! font-semibold! text-[#17334B] transition-colors focus-visible:ring-2 focus-visible:ring-[var(--teal)]/40 focus-visible:outline-none',
                            pressed
                                ? 'border-2 border-[#379F9A] bg-[#EEF8F7] px-[15px] text-[#102A43]'
                                : 'border border-[#C9D3D8] hover:border-[#379F9A]',
                            'disabled:cursor-not-allowed disabled:hover:border-[#C9D3D8]',
                            buttonClassName,
                        )}
                        data-testid={
                            testId ? `${testId}-${option.value}` : undefined
                        }
                    >
                        {option.icon && (
                            <option.icon
                                className="size-[18px] shrink-0"
                                aria-hidden="true"
                            />
                        )}
                        {option.label}
                    </button>
                );
            })}
        </div>
    );
}

/** A 24px checkbox with its label, the modal kit's yes/no control. */
export function ModalCheckbox({
    label,
    checked,
    onCheckedChange,
    'data-testid': testId,
}: {
    label: string;
    checked: boolean;
    onCheckedChange: (checked: boolean) => void;
    'data-testid'?: string;
}) {
    return (
        <label className="flex min-h-11 cursor-pointer items-start gap-3">
            <Checkbox
                checked={checked}
                onCheckedChange={(next) => onCheckedChange(next === true)}
                className="size-6 rounded-md border-2 border-[#C9D3D8] bg-white shadow-none data-[state=checked]:border-[#1F6F66] data-[state=checked]:bg-[#1F6F66] [&_svg]:size-4"
                data-testid={testId}
            />
            <span className="text-[15px] font-semibold text-[#102A43]">
                {label}
            </span>
        </label>
    );
}
