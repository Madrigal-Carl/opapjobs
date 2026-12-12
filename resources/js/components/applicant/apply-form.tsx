import { Pencil, Upload } from 'lucide-react';
import { useRef, useState, type ReactNode } from 'react';
import {
    ApplyError,
    ApplyFixList,
    ApplyPill,
    attachedFile,
    dropArea,
    dropHandlers,
} from '@/components/applicant/apply-field';
import { ApplyQuestion } from '@/components/applicant/apply-question';
import { ResumePicker } from '@/components/applicant/resume-dropzone';
import {
    RequiredDocumentUploads,
    type SupportingDocument,
} from '@/components/applicant/required-document-uploads';
import { formatFileSize } from '@/data/applicant-profile';
import type { ApplicationDraftRecord } from '@/data/application-draft-store';
import { COVER_LETTER_CHIPS } from '@/data/application-questions';
import {
    missingRequiredAnswers,
    type ApplicationAnswer,
} from '@/types/application-draft';
import type { ResumeDocument } from '@/types/applicant-profile';
import type { JobQuestion } from '@/types/job';

export type CoverLetterMode = 'write' | 'upload';

/** The white card every apply step sits in. */
export const applyCardClass =
    'apply-card box-border flex min-w-0 flex-col gap-7 rounded-lg border border-[#DBE3E5] bg-white px-4 py-6 md:p-8';

export function ApplyStepHeading({
    title,
    lede,
}: {
    title: string;
    lede: string;
}) {
    return (
        <div className="flex flex-col gap-1.5">
            <h2
                tabIndex={-1}
                className="m-0 font-serif text-[26px] font-extrabold tracking-[-0.03em] text-[#102A43] outline-none"
            >
                {title}
            </h2>
            <p className="m-0 text-base text-[#5D7180]">{lede}</p>
        </div>
    );
}

export function ApplicationStepForm({
    step,
    agency,
    draft,
    questions,
    documents,
    blocked,
    onPatch,
    onAnswer,
    onFileChange,
    requiredDocuments = [],
    supportingFiles = new Map(),
    onDocumentChange = () => {},
    coverMode = 'write',
    onCoverModeChange = () => {},
    coverFile = null,
    onCoverFileChange = () => {},
    children,
}: {
    step: 2 | 3;
    agency: string;
    draft: ApplicationDraftRecord;
    questions: JobQuestion[];
    documents: ResumeDocument[];
    blocked: string[];
    onPatch: (next: Partial<ApplicationDraftRecord>) => void;
    onAnswer: (questionId: string, value: ApplicationAnswer) => void;
    onFileChange?: (file: File | null) => void;
    requiredDocuments?: string[];
    supportingFiles?: ReadonlyMap<string, SupportingDocument>;
    onDocumentChange?: (name: string, file: SupportingDocument | null) => void;
    coverMode?: CoverLetterMode;
    onCoverModeChange?: (mode: CoverLetterMode) => void;
    coverFile?: File | null;
    onCoverFileChange?: (file: File | null) => void;
    /** The step's action bar, closing the card. */
    children?: ReactNode;
}) {
    const required = questions.filter((question) => question.required);
    // The agency's own order, numbered as the applicant sees it.
    const ordered = questions;
    const missing = missingRequiredAnswers(required, draft.answers);
    const hasResume = Boolean(draft.resumeId || draft.uploadedResume?.name);
    const resumeInvalid = blocked.length > 0 && !hasResume;
    const problems =
        step === 2
            ? [
                  ...(hasResume
                      ? []
                      : [{ id: 'apply-resume', label: 'Pick a resume' }]),
                  ...requiredDocuments.flatMap((name, index) =>
                      supportingFiles.has(name)
                          ? []
                          : [
                                {
                                    id: `apply-document-${index}`,
                                    label: `Add ${name}`,
                                },
                            ],
                  ),
              ]
            : missing.map((question) => ({
                  id: `question-${question.id}`,
                  label: `Answer question ${ordered.indexOf(question) + 1}`,
              }));

    return (
        <section
            className={applyCardClass}
            data-testid="form-apply-application"
        >
            <ApplyStepHeading
                title={step === 2 ? 'Documents' : 'Questions'}
                lede={
                    step === 2
                        ? 'Pick your resume. Add required files.'
                        : `From ${agency}${required.length ? ` · ${required.length} required` : ''}`
                }
            />
            {blocked.length > 0 && problems.length > 0 && (
                <ApplyFixList problems={problems} />
            )}
            {step === 2 && (
                <>
                    <fieldset
                        id="apply-resume"
                        className="m-0 flex min-w-0 flex-col gap-3 border-0 p-0"
                    >
                        <legend className="mb-1 w-full p-0">
                            <span className="flex items-center justify-between gap-3">
                                <span className="font-serif text-[19px] font-bold text-[#102A43]">
                                    Resume
                                </span>
                                <ApplyPill done={hasResume} />
                            </span>
                        </legend>
                        <ResumePicker
                            draft={draft}
                            documents={documents}
                            invalid={resumeInvalid}
                            onPatch={onPatch}
                            onFileChange={onFileChange ?? (() => {})}
                        />
                        {resumeInvalid && (
                            <ApplyError id="apply-resume-error">
                                Pick a resume.
                            </ApplyError>
                        )}
                    </fieldset>
                    <RequiredDocumentUploads
                        names={requiredDocuments}
                        files={supportingFiles}
                        blocked={blocked.length > 0}
                        onChange={onDocumentChange}
                        documents={documents}
                    />
                    <CoverLetter
                        draft={draft}
                        mode={coverMode}
                        onModeChange={onCoverModeChange}
                        file={coverFile}
                        onFileChange={onCoverFileChange}
                        onPatch={onPatch}
                    />
                </>
            )}
            {step === 3 && (
                <div className="flex flex-col gap-7">
                    {ordered.map((question, index) => (
                        <div
                            key={question.id}
                            className="not-first:border-t not-first:border-[#E7ECEC] not-first:pt-7"
                        >
                            <ApplyQuestion
                                question={question}
                                number={index + 1}
                                total={ordered.length}
                                answer={draft.answers[question.id]}
                                invalid={
                                    blocked.length > 0 &&
                                    missing.includes(question)
                                }
                                onAnswer={onAnswer}
                            />
                        </div>
                    ))}
                </div>
            )}
            {children}
        </section>
    );
}

function CoverLetter({
    draft,
    mode,
    onModeChange,
    file,
    onFileChange,
    onPatch,
}: {
    draft: ApplicationDraftRecord;
    mode: CoverLetterMode;
    onModeChange: (mode: CoverLetterMode) => void;
    file: File | null;
    onFileChange: (file: File | null) => void;
    onPatch: (next: Partial<ApplicationDraftRecord>) => void;
}) {
    const [dragging, setDragging] = useState(false);
    const [fileError, setFileError] = useState('');
    const inputRef = useRef<HTMLInputElement>(null);

    const chooseFile = (selected?: File) => {
        setDragging(false);
        if (!selected) return;
        const message = !/\.(pdf|docx)$/i.test(selected.name)
            ? 'Choose a PDF or DOCX file.'
            : selected.size > 10 * 1024 * 1024
              ? 'Choose a file no larger than 10 MB.'
              : '';
        setFileError(message);
        if (!message) onFileChange(selected);
    };
    const tab = (value: CoverLetterMode, label: string, icon: ReactNode) => (
        <button
            type="button"
            aria-pressed={mode === value}
            onClick={() => onModeChange(value)}
            className={`inline-flex h-12 items-center justify-center gap-2 rounded-[7px] text-base! font-bold! ${mode === value ? 'bg-[#183B56] text-white' : 'bg-transparent text-[#183B56] hover:bg-[#F3F7F5]'}`}
            data-testid={`button-apply-cover-${value}`}
        >
            {icon}
            {label}
        </button>
    );

    return (
        <section
            id="apply-optional"
            aria-labelledby="apply-cover-title"
            className="flex flex-col gap-3 border-t border-[#E7ECEC] pt-7"
        >
            <div className="flex items-center justify-between gap-3">
                <h3
                    id="apply-cover-title"
                    className="m-0 font-serif text-[19px] font-bold text-[#102A43]"
                >
                    Cover letter
                </h3>
                <span className="text-sm text-[#5D7180]">Optional</span>
            </div>
            <div
                role="group"
                aria-label="Add cover letter by"
                className="box-border grid max-w-[400px] grid-cols-2 gap-1 rounded-[10px] border border-[#C9D3D6] bg-white p-1"
            >
                {tab('write', 'Write', <Pencil size={18} aria-hidden="true" />)}
                {tab(
                    'upload',
                    'Upload file',
                    <Upload size={18} aria-hidden="true" />,
                )}
            </div>
            {mode === 'write' ? (
                <>
                    <textarea
                        id="apply-cover-letter"
                        aria-labelledby="apply-cover-title"
                        rows={5}
                        value={draft.coverLetter}
                        placeholder="Why you fit this role"
                        onChange={(event) =>
                            onPatch({ coverLetter: event.target.value })
                        }
                        className="box-border min-h-[140px] w-full resize-y rounded-lg border border-[#C9D3D6] bg-white px-4 py-3.5 text-base! leading-[1.6] text-[#17334B] outline-none! placeholder:text-[#5D7180] focus:border-[#379F9A] focus:ring-2 focus:ring-[#379F9A]/25"
                        data-testid="input-apply-cover-letter"
                    />
                    <div className="flex flex-wrap gap-2">
                        {COVER_LETTER_CHIPS.map((chip) => (
                            <button
                                key={chip.slug}
                                type="button"
                                className="h-11 rounded-full border border-[#C9D3D6] bg-white px-4 text-[15px]! text-[#17334B] hover:border-[#9FC9C5] hover:bg-[#F3F7F5]"
                                onClick={() =>
                                    onPatch({
                                        coverLetter: `${draft.coverLetter.trim()}${draft.coverLetter.trim() ? ' ' : ''}${chip.snippet}`,
                                    })
                                }
                                data-testid={`chip-apply-${chip.slug}`}
                            >
                                + {chip.label}
                            </button>
                        ))}
                    </div>
                </>
            ) : (
                <div
                    className={dragging ? 'is-dragging' : ''}
                    {...dropHandlers(setDragging, chooseFile)}
                    data-testid="dropzone-apply-cover-letter"
                >
                    <input
                        ref={inputRef}
                        id="apply-cover-letter"
                        type="file"
                        accept=".pdf,.docx"
                        className="sr-only"
                        aria-label="Upload your cover letter"
                        aria-invalid={Boolean(fileError) || undefined}
                        aria-describedby={
                            fileError ? 'apply-cover-error' : undefined
                        }
                        data-testid="input-apply-cover-letter-file"
                        onChange={(event) => {
                            chooseFile(event.target.files?.[0]);
                            event.target.value = '';
                        }}
                    />
                    {file
                        ? attachedFile({
                              name: file.name,
                              size: formatFileSize(file.size),
                              removeLabel: 'Remove cover letter',
                              removeTestId: 'button-apply-cover-remove',
                              onRemove: () => {
                                  setFileError('');
                                  onFileChange(null);
                                  inputRef.current?.focus();
                              },
                          })
                        : dropArea({
                              title: 'Drag your cover letter here',
                              hint: 'PDF or DOCX',
                              dragging,
                              onBrowse: () => inputRef.current?.click(),
                              browseTestId: 'button-apply-cover-browse',
                          })}
                    {fileError && (
                        <div className="mt-3">
                            <ApplyError id="apply-cover-error">
                                {fileError}
                            </ApplyError>
                        </div>
                    )}
                </div>
            )}
        </section>
    );
}
