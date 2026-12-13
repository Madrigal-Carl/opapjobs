import { Form } from '@inertiajs/react';
import { REGEXP_ONLY_DIGITS } from 'input-otp';
import { CircleCheck } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import AlertError from '@/components/alert-error';
import InputError from '@/components/input-error';
import {
    Modal,
    ModalAction,
    ModalCancel,
    ModalField,
    modalInputClasses,
} from '@/components/modal';
import { Input } from '@/components/ui/input';
import {
    InputOTP,
    InputOTPGroup,
    InputOTPSlot,
} from '@/components/ui/input-otp';
import { Spinner } from '@/components/ui/spinner';
import { useClipboard } from '@/hooks/use-clipboard';
import { OTP_MAX_LENGTH } from '@/hooks/use-two-factor-auth';
import { confirm } from '@/routes/two-factor';

function TwoFactorSetupStep({
    qrCodeSvg,
    manualSetupKey,
    errors,
}: {
    qrCodeSvg: string | null;
    manualSetupKey: string | null;
    errors: string[];
}) {
    const [copiedText, copy] = useClipboard();
    const copied = manualSetupKey !== null && copiedText === manualSetupKey;

    if (errors?.length) {
        return <AlertError errors={errors} />;
    }

    return (
        <>
            <div className="flex justify-center">
                <div className="flex size-[184px] items-center justify-center rounded-xl border border-[#DBE3E5] bg-white p-3">
                    {qrCodeSvg ? (
                        <div
                            role="img"
                            aria-label="QR code"
                            className="size-full [&_svg]:size-full"
                            dangerouslySetInnerHTML={{ __html: qrCodeSvg }}
                        />
                    ) : (
                        <Spinner />
                    )}
                </div>
            </div>

            <ModalField label="Or enter this setup key" htmlFor="setup-key">
                <div className="flex gap-2">
                    <Input
                        id="setup-key"
                        type="text"
                        readOnly
                        value={manualSetupKey ?? ''}
                        placeholder="Loading…"
                        className={`${modalInputClasses} bg-white! font-mono tracking-[0.04em] text-[#17334B]!`}
                    />
                    <ModalCancel
                        onClick={() => manualSetupKey && copy(manualSetupKey)}
                        disabled={!manualSetupKey}
                        aria-label="Copy setup key"
                        className="shrink-0"
                    >
                        {copied ? 'Copied' : 'Copy'}
                    </ModalCancel>
                </div>
            </ModalField>
        </>
    );
}

const VERIFY_FORM_ID = 'form-two-factor-verify';

function TwoFactorVerificationStep({
    onClose,
    onCodeChange,
    onProcessingChange,
}: {
    onClose: () => void;
    onCodeChange: (code: string) => void;
    onProcessingChange: (processing: boolean) => void;
}) {
    const pinInputContainerRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        setTimeout(() => {
            pinInputContainerRef.current?.querySelector('input')?.focus();
        }, 0);
    }, []);

    return (
        <Form
            id={VERIFY_FORM_ID}
            {...confirm.form()}
            onStart={() => onProcessingChange(true)}
            onFinish={() => onProcessingChange(false)}
            onSuccess={() => onClose()}
            resetOnError
            resetOnSuccess
        >
            {({
                processing,
                errors,
            }: {
                processing: boolean;
                errors?: { confirmTwoFactorAuthentication?: { code?: string } };
            }) => (
                <div
                    ref={pinInputContainerRef}
                    className="flex flex-col items-center gap-3"
                >
                    <InputOTP
                        id="otp"
                        name="code"
                        maxLength={OTP_MAX_LENGTH}
                        onChange={onCodeChange}
                        disabled={processing}
                        pattern={REGEXP_ONLY_DIGITS}
                        autoFocus
                    >
                        <InputOTPGroup className="gap-2">
                            {Array.from(
                                { length: OTP_MAX_LENGTH },
                                (_, index) => (
                                    <InputOTPSlot
                                        key={index}
                                        index={index}
                                        aria-label={`Digit ${index + 1}`}
                                        className="h-[60px] w-[52px] rounded-[10px] border border-[#C9D3D8] text-2xl font-bold text-[#17334B] shadow-none first:rounded-[10px] last:rounded-[10px] sm:w-[52px]"
                                    />
                                ),
                            )}
                        </InputOTPGroup>
                    </InputOTP>
                    <InputError
                        message={errors?.confirmTwoFactorAuthentication?.code}
                    />
                </div>
            )}
        </Form>
    );
}

type Props = {
    isOpen: boolean;
    onClose: () => void;
    requiresConfirmation: boolean;
    twoFactorEnabled: boolean;
    qrCodeSvg: string | null;
    manualSetupKey: string | null;
    clearSetupData: () => void;
    fetchSetupData: () => Promise<void>;
    errors: string[];
};

export default function TwoFactorSetupModal({
    isOpen,
    onClose,
    requiresConfirmation,
    twoFactorEnabled,
    qrCodeSvg,
    manualSetupKey,
    clearSetupData,
    fetchSetupData,
    errors,
}: Props) {
    const [showVerificationStep, setShowVerificationStep] =
        useState<boolean>(false);

    const [code, setCode] = useState('');
    const [verifying, setVerifying] = useState(false);

    const modalConfig = useMemo<{
        title: string;
        description: string;
        buttonText: string;
    }>(() => {
        if (twoFactorEnabled) {
            return {
                title: 'Two-factor authentication enabled',
                description:
                    'Two-factor authentication is now enabled. Scan the QR code or enter the setup key in your authenticator app.',
                buttonText: 'Close',
            };
        }

        if (showVerificationStep) {
            return {
                title: 'Verify authentication code',
                description:
                    'Enter the 6-digit code from your authenticator app.',
                buttonText: 'Continue',
            };
        }

        return {
            title: 'Enable two-factor authentication',
            description:
                'To finish enabling two-factor authentication, scan the QR code or enter the setup key in your authenticator app.',
            buttonText: 'Continue',
        };
    }, [twoFactorEnabled, showVerificationStep]);

    const resetModalState = useCallback(() => {
        if (twoFactorEnabled) {
            clearSetupData();
        }

        setShowVerificationStep(false);
        setCode('');
    }, [clearSetupData, twoFactorEnabled]);

    const handleClose = useCallback(() => {
        resetModalState();
        onClose();
    }, [onClose, resetModalState]);

    const handleModalNextStep = useCallback(() => {
        if (requiresConfirmation) {
            setShowVerificationStep(true);

            return;
        }

        clearSetupData();
        handleClose();
    }, [requiresConfirmation, clearSetupData, handleClose]);

    const fetchSetupDataRef = useRef(fetchSetupData);

    useEffect(() => {
        fetchSetupDataRef.current = fetchSetupData;
    }, [fetchSetupData]);

    useEffect(() => {
        if (isOpen && !qrCodeSvg) {
            void fetchSetupDataRef.current();
        }
    }, [isOpen, qrCodeSvg]);

    return (
        <Modal
            open={isOpen}
            onOpenChange={(open) => {
                if (!open && !verifying) {
                    handleClose();
                }
            }}
            tone="teal"
            icon={CircleCheck}
            title={modalConfig.title}
            description={modalConfig.description}
            width={520}
            locked={verifying}
            footer={
                showVerificationStep ? (
                    <>
                        <ModalCancel
                            onClick={() => {
                                setShowVerificationStep(false);
                                setCode('');
                            }}
                            disabled={verifying}
                        >
                            Back
                        </ModalCancel>
                        <ModalAction
                            type="submit"
                            form={VERIFY_FORM_ID}
                            busy={verifying}
                            disabled={code.length < OTP_MAX_LENGTH}
                        >
                            Continue
                        </ModalAction>
                    </>
                ) : errors?.length ? (
                    <ModalCancel onClick={handleClose}>Close</ModalCancel>
                ) : (
                    <ModalAction
                        onClick={handleModalNextStep}
                        className="w-full sm:flex-1"
                    >
                        {modalConfig.buttonText}
                    </ModalAction>
                )
            }
        >
            {showVerificationStep ? (
                <TwoFactorVerificationStep
                    onClose={handleClose}
                    onCodeChange={setCode}
                    onProcessingChange={setVerifying}
                />
            ) : (
                <TwoFactorSetupStep
                    qrCodeSvg={qrCodeSvg}
                    manualSetupKey={manualSetupKey}
                    errors={errors}
                />
            )}
        </Modal>
    );
}
