import { FileText, Upload } from 'lucide-react';
import { useRef, useState } from 'react';
import {
    ApplyError,
    attachedFile,
    dropArea,
    dropHandlers,
    fileOption,
} from '@/components/applicant/apply-field';
import { formatFileSize } from '@/data/applicant-profile';
import type { ApplicationDraftRecord } from '@/data/application-draft-store';
import type { ResumeDocument } from '@/types/applicant-profile';

const optionIcon = (selectedUpload: boolean) => (
    <span
        aria-hidden="true"
        className={`grid size-11 shrink-0 place-items-center rounded-lg ${selectedUpload ? 'bg-[#F3F7F5] text-[#183B56]' : 'bg-[#D9EEEB] text-[#1F6F66]'}`}
    >
        {selectedUpload ? <Upload size={22} /> : <FileText size={22} />}
    </span>
);

export function ResumePicker({
    draft,
    documents,
    invalid,
    onPatch,
    onFileChange,
}: {
    draft: ApplicationDraftRecord;
    documents: ResumeDocument[];
    invalid: boolean;
    onPatch: (next: Partial<ApplicationDraftRecord>) => void;
    onFileChange: (file: File | null) => void;
}) {
    const [dragging, setDragging] = useState(false);
    const [fileError, setFileError] = useState('');
    const [attachmentVersion, setAttachmentVersion] = useState(0);
    const inputRef = useRef<HTMLInputElement>(null);
    const errorId = invalid ? 'apply-resume-error' : undefined;

    function chooseFile(file?: File): void {
        setDragging(false);

        if (!file) {
            return;
        }

        if (!/\.(pdf|docx)$/i.test(file.name)) {
            setFileError('Choose a PDF or DOCX file.');

            return;
        }
        if (file.size > 10 * 1024 * 1024) {
            setFileError('Choose a file no larger than 10 MB.');
            return;
        }

        setFileError('');
        setAttachmentVersion((version) => version + 1);
        onFileChange(file);
        onPatch({
            resumeId: null,
            uploadedResume: {
                name: file.name,
                size: formatFileSize(file.size),
            },
        });
    }

    return (
        <>
            <div
                className="flex flex-col gap-3"
                role="radiogroup"
                aria-label="Resume to send"
                aria-required="true"
                aria-invalid={invalid || undefined}
                aria-describedby={errorId}
            >
                {documents.map((document) =>
                    fileOption({
                        name: document.name,
                        meta: `From profile · ${document.size}`,
                        checked: draft.resumeId === document.id,
                        invalid,
                        icon: optionIcon(false),
                        radioName: 'resume',
                        describedBy: errorId,
                        testId: `radio-resume-${document.id}`,
                        onSelect: () => {
                            setFileError('');
                            onFileChange(null);
                            onPatch({
                                resumeId: document.id,
                                uploadedResume: null,
                            });
                        },
                    }),
                )}
                {fileOption({
                    name: 'Upload a new file',
                    meta: 'PDF or DOCX',
                    checked: Boolean(draft.uploadedResume),
                    invalid,
                    icon: optionIcon(true),
                    radioName: 'resume',
                    describedBy: errorId,
                    testId: 'radio-resume-upload',
                    onSelect: () => {
                        onFileChange(null);
                        onPatch({
                            resumeId: null,
                            uploadedResume: { name: '', size: '' },
                        });
                    },
                })}
            </div>
            {draft.uploadedResume && (
                <div
                    className={dragging ? 'is-dragging' : ''}
                    {...dropHandlers(setDragging, chooseFile)}
                    data-testid="dropzone-apply-resume"
                >
                    <input
                        ref={inputRef}
                        type="file"
                        accept=".pdf,.docx"
                        className="sr-only"
                        aria-label="Upload your resume"
                        aria-invalid={
                            Boolean(fileError) || invalid || undefined
                        }
                        aria-describedby={
                            fileError ? 'apply-upload-error' : errorId
                        }
                        data-testid="input-apply-upload"
                        onChange={(event) => {
                            chooseFile(event.target.files?.[0]);
                            event.target.value = '';
                        }}
                    />
                    {draft.uploadedResume.name
                        ? attachedFile({
                              name: draft.uploadedResume.name,
                              size: draft.uploadedResume.size,
                              removeLabel: 'Remove resume',
                              removeTestId: 'button-apply-upload-remove',
                              version: attachmentVersion,
                              onRemove: () => {
                                  setFileError('');
                                  onFileChange(null);
                                  onPatch({
                                      uploadedResume: { name: '', size: '' },
                                  });
                                  inputRef.current?.focus();
                              },
                          })
                        : dropArea({
                              title: 'Drag your resume here',
                              large: true,
                              hint: 'PDF or DOCX',
                              dragging,
                              onBrowse: () => inputRef.current?.click(),
                              browseTestId: 'button-apply-upload-browse',
                          })}
                    {fileError && (
                        <div id="apply-upload-error" className="mt-3">
                            <ApplyError>{fileError}</ApplyError>
                        </div>
                    )}
                </div>
            )}
        </>
    );
}
