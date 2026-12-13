import { Archive, Pencil, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import {
    Modal,
    ModalAction,
    ModalCancel,
    type ModalTone,
} from '@/components/modal';

type EntitySheetProps = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    /** Title naming the record, e.g. "Edit agency". */
    title: ReactNode;
    /** One line saying what the form does. */
    description: ReactNode;
    children: ReactNode;
    /** Footer actions. Pass SheetSaveActions, or Archive + Edit for details. */
    footer?: ReactNode;
    /** Details views use navy with their own icon; edit forms teal + pencil. */
    tone?: ModalTone;
    icon?: LucideIcon;
    width?: number;
    /** Kept for callers; every form is one 600px column now. */
    size?: 'default' | 'wide';
    /** Lays the footer out as Archive on the left, Edit on the right. */
    footerSpread?: boolean;
    'data-testid'?: string;
};

/**
 * Details and edit forms for one record, as a centred modal (the design has
 * no side panels). Escape and the close button route through `onOpenChange`,
 * so a caller with unsaved edits can confirm before closing.
 */
export function EntitySheet({
    open,
    onOpenChange,
    title,
    description,
    children,
    footer,
    tone = 'teal',
    icon = Pencil,
    width = 600,
    footerSpread = false,
    'data-testid': testId,
}: EntitySheetProps) {
    return (
        <Modal
            open={open}
            onOpenChange={onOpenChange}
            tone={tone}
            icon={icon}
            title={title}
            description={description}
            width={width}
            data-testid={testId}
            footer={
                footer &&
                (footerSpread ? (
                    <div className="flex w-full flex-col-reverse gap-3 sm:w-full! sm:flex-row sm:justify-between [&>*]:w-full sm:[&>*]:w-auto">
                        {footer}
                    </div>
                ) : (
                    footer
                ))
            }
        >
            {children}
        </Modal>
    );
}

/**
 * The two footer buttons every edit form ends with: Cancel and an amber
 * Save. `saving` drives the spinner and `aria-busy`.
 */
export function SheetSaveActions({
    onCancel,
    onSave,
    saveLabel = 'Save changes',
    saving = false,
    saveDisabled = false,
    'data-testid': testId,
}: {
    onCancel: () => void;
    onSave: () => void;
    saveLabel?: string;
    saving?: boolean;
    saveDisabled?: boolean;
    'data-testid'?: string;
}) {
    return (
        <>
            <ModalCancel onClick={onCancel} disabled={saving} />
            <ModalAction
                onClick={onSave}
                busy={saving}
                disabled={saveDisabled}
                data-testid={testId ?? 'sheet-save'}
            >
                {saveLabel}
            </ModalAction>
        </>
    );
}

/**
 * Footer of a details modal: Archive (red text) on the left, Edit on the
 * right. Leaves out whichever the record can't do; Close when neither.
 */
export function SheetDetailActions({
    onArchive,
    onEdit,
    editLabel = 'Edit',
    onClose,
    'data-testid': testId,
}: {
    onArchive?: () => void;
    onEdit?: () => void;
    editLabel?: string;
    onClose: () => void;
    'data-testid'?: string;
}) {
    if (!onArchive && !onEdit) {
        return (
            <>
                <span className="hidden sm:block" />
                <ModalCancel onClick={onClose}>Close</ModalCancel>
            </>
        );
    }

    return (
        <>
            {onArchive ? (
                <ModalCancel
                    onClick={onArchive}
                    className="text-[#B42318] hover:text-[#9A1D14]"
                    data-testid={testId ? `${testId}-archive` : undefined}
                >
                    <Archive aria-hidden="true" />
                    Archive
                </ModalCancel>
            ) : (
                <span className="hidden sm:block" />
            )}
            {onEdit && (
                <ModalAction
                    onClick={onEdit}
                    data-testid={testId ? `${testId}-edit` : undefined}
                >
                    <Pencil aria-hidden="true" />
                    {editLabel}
                </ModalAction>
            )}
        </>
    );
}
