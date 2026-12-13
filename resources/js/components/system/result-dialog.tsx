import { CircleCheck, Info } from 'lucide-react';
import type { ComponentProps } from 'react';
import { Modal, ModalAction } from '@/components/modal';

type ResultDialogProps = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    variant: 'success' | 'error';
    title: string;
    description: string;
    closeLabel?: string;
    onCloseAutoFocus?: ComponentProps<typeof Modal>['onCloseAutoFocus'];
};

export function ResultDialog({
    open,
    onOpenChange,
    variant,
    title,
    description,
    closeLabel = 'Close',
    onCloseAutoFocus,
}: ResultDialogProps) {
    return (
        <Modal
            open={open}
            onOpenChange={onOpenChange}
            centered
            tone={variant === 'success' ? 'teal' : 'red'}
            icon={variant === 'success' ? CircleCheck : Info}
            title={title}
            description={description}
            width={480}
            onCloseAutoFocus={onCloseAutoFocus}
            data-testid="dialog-result"
            footer={
                <ModalAction
                    className="sm:min-w-[220px]"
                    onClick={() => onOpenChange(false)}
                >
                    {closeLabel}
                </ModalAction>
            }
        />
    );
}
