import { Archive, CircleCheck, Pause, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import {
    Modal,
    ModalAction,
    ModalCancel,
    ModalConsequences,
    type ModalTone,
} from '@/components/modal';

type ConfirmDialogProps = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    title: string;
    /** One line naming the record so the user knows what is affected. */
    description: string;
    /** Concrete consequences with counts. Rendered as the "What happens" list. */
    consequences?: string[];
    /** Extra content under the consequences, e.g. a date or reason field. */
    children?: ReactNode;
    confirmLabel: string;
    cancelLabel?: string;
    /** Destructive actions use the red confirm button; everything else amber. */
    destructive?: boolean;
    /** Pauses (suspend, close) use the amber pause icon. */
    pause?: boolean;
    tone?: ModalTone;
    icon?: LucideIcon;
    /** Icon shown before the confirm label. */
    confirmIcon?: LucideIcon;
    width?: number;
    onConfirm: () => void;
    busy?: boolean;
    /** Blocks confirming while the dialog explains why it can't go ahead. */
    confirmDisabled?: boolean;
    /** Lets a caller send focus back to the control that opened the dialog. */
    onCloseAutoFocus?: (event: Event) => void;
    'data-testid'?: string;
};

/**
 * Impact-before-action confirmation (spec §5.5). Always states the concrete
 * consequence — with counts where they matter — rather than a generic
 * "Are you sure?", and names the primary action in the user's words.
 */
export function ConfirmDialog({
    open,
    onOpenChange,
    title,
    description,
    consequences,
    children,
    confirmLabel,
    cancelLabel = 'Cancel',
    destructive = false,
    pause = false,
    tone,
    icon,
    confirmIcon: ConfirmIcon,
    width = 520,
    onConfirm,
    busy = false,
    confirmDisabled = false,
    onCloseAutoFocus,
    'data-testid': testId,
}: ConfirmDialogProps) {
    const resolvedTone: ModalTone =
        tone ?? (destructive ? 'red' : pause ? 'amber' : 'teal');
    const resolvedIcon =
        icon ?? (destructive ? Archive : pause ? Pause : CircleCheck);

    return (
        <Modal
            open={open}
            onOpenChange={onOpenChange}
            tone={resolvedTone}
            icon={resolvedIcon}
            title={title}
            description={description}
            width={width}
            locked={busy}
            onCloseAutoFocus={onCloseAutoFocus}
            data-testid={testId}
            footer={
                <>
                    <ModalCancel
                        onClick={() => onOpenChange(false)}
                        disabled={busy}
                    >
                        {cancelLabel}
                    </ModalCancel>
                    <ModalAction
                        danger={destructive}
                        busy={busy}
                        disabled={confirmDisabled}
                        onClick={onConfirm}
                        data-testid="confirm-dialog-confirm"
                    >
                        {ConfirmIcon && !busy && (
                            <ConfirmIcon
                                className="size-4"
                                aria-hidden="true"
                            />
                        )}
                        {confirmLabel}
                    </ModalAction>
                </>
            }
        >
            {(consequences && consequences.length > 0) || children ? (
                <>
                    {consequences && consequences.length > 0 && (
                        <ModalConsequences
                            items={consequences}
                            danger={destructive}
                        />
                    )}
                    {children}
                </>
            ) : null}
        </Modal>
    );
}
