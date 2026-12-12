import { FileText } from 'lucide-react';
import { useState } from 'react';
import {
    ApplyError,
    ApplyPill,
    attachedFile,
    dropArea,
    dropHandlers,
    fileOption,
    focusApplyField,
} from '@/components/applicant/apply-field';
import { formatFileSize } from '@/data/applicant-profile';
import type { ResumeDocument } from '@/types/applicant-profile';

/** A required document: a new upload, or a PDF already on the profile. */
export type SupportingDocument = File | ResumeDocument;

/** Profile files carry an id; a freshly chosen `File` does not. */
export const isProfileDocument = (
    value: SupportingDocument,
): value is ResumeDocument => 'id' in value;

export function RequiredDocumentUploads({
    names,
    files,
    blocked,
    onChange,
    documents = [],
}: {
    names: string[];
    files: ReadonlyMap<string, SupportingDocument>;
    blocked: boolean;
    onChange: (name: string, file: SupportingDocument | null) => void;
    /** The applicant's profile files; only PDFs can stand in for a document. */
    documents?: ResumeDocument[];
}) {
    const profilePdfs = documents.filter((document) =>
        /\.pdf$/i.test(document.name),
    );

    const [errors, setErrors] = useState<Record<number, string>>({});
    const [draggingIndex, setDraggingIndex] = useState<number | null>(null);
    const [attachmentVersions, setAttachmentVersions] = useState<
        Record<number, number>
    >({});

    return names.map((name, index) => {
        const chosen = files.get(name);
        const file = chosen && !isProfileDocument(chosen) ? chosen : undefined;
        const picked = chosen && isProfileDocument(chosen) ? chosen : undefined;
        const id = `apply-document-${index}`;
        const error =
            errors[index] || (blocked && !chosen ? `Add your ${name}.` : '');

        const chooseFile = (selected?: File) => {
            setDraggingIndex(null);
            if (!selected) return;
            const message =
                !/\.pdf$/i.test(selected.name) ||
                (selected.type !== '' && selected.type !== 'application/pdf')
                    ? 'Choose a PDF file.'
                    : selected.size > 10 * 1024 * 1024
                      ? 'Choose a PDF no larger than 10 MB.'
                      : '';
            setErrors((current) => ({ ...current, [index]: message }));
            if (!message) {
                setAttachmentVersions((versions) => ({
                    ...versions,
                    [index]: (versions[index] ?? 0) + 1,
                }));
                onChange(name, selected);
            }
        };

        return (
            <section
                key={name}
                aria-labelledby={`${id}-title`}
                className="flex flex-col gap-3 border-t border-[#E7ECEC] pt-7"
            >
                <div className="flex items-center justify-between gap-3">
                    <h3
                        id={`${id}-title`}
                        className="m-0 font-serif text-[19px] font-bold text-[#102A43]"
                    >
                        {name}
                    </h3>
                    <ApplyPill done={Boolean(chosen)} />
                </div>
                <p
                    className="-mt-1.5 mb-0 text-[15px] text-[#5D7180]"
                    id={`${id}-hint`}
                >
                    PDF · max 10 MB
                </p>
                {profilePdfs.length > 0 && (
                    <div
                        className="flex flex-col gap-3"
                        role="radiogroup"
                        aria-label={`${name} from your profile`}
                        aria-invalid={Boolean(error) || undefined}
                    >
                        {profilePdfs.map((document) =>
                            fileOption({
                                name: document.name,
                                meta: `From profile · ${document.size}`,
                                checked: picked?.id === document.id,
                                icon: (
                                    <span
                                        aria-hidden="true"
                                        className="grid size-11 shrink-0 place-items-center rounded-lg bg-[#D9EEEB] text-[#1F6F66]"
                                    >
                                        <FileText size={22} />
                                    </span>
                                ),
                                radioName: `${id}-profile`,
                                testId: `radio-required-document-${index}-${document.id}`,
                                onSelect: () => {
                                    setErrors((current) => ({
                                        ...current,
                                        [index]: '',
                                    }));
                                    onChange(name, document);
                                },
                            }),
                        )}
                    </div>
                )}
                <div
                    className={draggingIndex === index ? 'is-dragging' : ''}
                    {...dropHandlers(
                        (dragging) => setDraggingIndex(dragging ? index : null),
                        chooseFile,
                    )}
                    data-testid={`dropzone-required-document-${index}`}
                >
                    <input
                        id={id}
                        type="file"
                        accept=".pdf,application/pdf"
                        className="sr-only"
                        aria-label={`Upload ${name}`}
                        aria-required="true"
                        aria-invalid={Boolean(error) || undefined}
                        aria-describedby={`${id}-hint${error ? ` ${id}-error` : ''}`}
                        data-testid={`input-required-document-${index}`}
                        onChange={(event) => {
                            chooseFile(event.target.files?.[0]);
                            event.target.value = '';
                        }}
                    />
                    {file
                        ? attachedFile({
                              name: file.name,
                              size: formatFileSize(file.size),
                              removeLabel: `Remove ${name}`,
                              removeTestId: `button-remove-required-document-${index}`,
                              version: attachmentVersions[index] ?? 0,
                              onRemove: () => {
                                  setErrors((current) => ({
                                      ...current,
                                      [index]: '',
                                  }));
                                  onChange(name, null);
                                  requestAnimationFrame(() =>
                                      focusApplyField(id),
                                  );
                              },
                          })
                        : dropArea({
                              title: `Drag your ${name} here`,
                              dragging: draggingIndex === index,
                              invalid: Boolean(error),
                              onBrowse: () =>
                                  document.getElementById(id)?.click(),
                          })}
                </div>
                {error && <ApplyError id={`${id}-error`}>{error}</ApplyError>}
            </section>
        );
    });
}
