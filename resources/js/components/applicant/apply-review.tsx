import { CircleAlert, FileText, Pencil, ShieldCheck } from 'lucide-react';
import type { ReactNode } from 'react';
import {
    ApplyStepHeading,
    applyCardClass,
} from '@/components/applicant/apply-form';
import type { SupportingDocument } from '@/components/applicant/required-document-uploads';
import type { ApplicationDraftRecord } from '@/data/application-draft-store';
import type { ResumeDocument } from '@/types/applicant-profile';
import type { JobQuestion } from '@/types/job';

export function ReviewStep({
    draft,
    questions,
    documents,
    onEditSection,
    requiredDocuments = [],
    supportingFiles = new Map(),
    coverFileName,
    children,
}: {
    draft: ApplicationDraftRecord;
    questions: JobQuestion[];
    documents: ResumeDocument[];
    onEditSection: (id: string) => void;
    requiredDocuments?: string[];
    supportingFiles?: ReadonlyMap<string, SupportingDocument>;
    /** Set when the cover letter is sent as a file instead of typed text. */
    coverFileName?: string;
    /** The step's action bar, closing the card. */
    children?: ReactNode;
}) {
    const resumeName =
        draft.uploadedResume?.name ||
        documents.find((item) => item.id === draft.resumeId)?.name ||
        '';
    const ordered = questions;

    return (
        <section className={`${applyCardClass} gap-6!`}>
            <ApplyStepHeading
                title="Review"
                lede="Check, then send. After that you can only withdraw."
            />
            <ReviewSection
                title="Documents"
                target="apply-resume"
                onEdit={onEditSection}
            >
                <ReviewRow label="Resume" value={resumeName} required isFile />
                {requiredDocuments.map((name) => (
                    <ReviewRow
                        key={name}
                        label={name}
                        value={supportingFiles.get(name)?.name ?? ''}
                        required
                        isFile
                    />
                ))}
                <ReviewRow
                    label="Cover letter"
                    value={coverFileName ?? draft.coverLetter}
                    isFile={coverFileName !== undefined}
                />
            </ReviewSection>
            {ordered.length > 0 && (
                <ReviewSection
                    title="Questions"
                    target={`question-${ordered[0].id}`}
                    onEdit={onEditSection}
                >
                    {ordered.map((question) => (
                        <ReviewRow
                            key={question.id}
                            label={question.label}
                            value={
                                typeof draft.answers[question.id] === 'string'
                                    ? (draft.answers[question.id] as string)
                                    : ((
                                          draft.answers[question.id] as
                                              | string[]
                                              | undefined
                                      )?.join(', ') ?? '')
                            }
                            required={question.required}
                        />
                    ))}
                </ReviewSection>
            )}
            <p className="m-0 flex gap-3 rounded-lg bg-[#F3F7F5] px-5 py-4 text-[15px] text-[#17334B]">
                <ShieldCheck
                    size={22}
                    className="shrink-0 text-[#1F6F66]"
                    aria-hidden="true"
                />
                By sending, you confirm these details are yours. The agency may
                share them with the employer.
            </p>
            {children}
        </section>
    );
}

function ReviewSection({
    title,
    target,
    onEdit,
    children,
}: {
    title: string;
    target: string;
    onEdit: (id: string) => void;
    children: ReactNode;
}) {
    return (
        <section
            aria-label={title}
            className="overflow-hidden rounded-lg border border-[#DBE3E5]"
        >
            <div className="flex items-center gap-3 bg-[#F3F7F5] py-2 pr-2 pl-5">
                <h3 className="m-0 flex-1 font-serif text-lg font-bold text-[#102A43]">
                    {title}
                </h3>
                <a
                    href={`#${target}`}
                    className="inline-flex min-h-11 items-center gap-1.5 px-3 text-[15px] font-bold text-[#1F6F66] no-underline hover:text-[#102A43]"
                    onClick={(event) => {
                        event.preventDefault();
                        onEdit(target);
                    }}
                    data-testid={`button-review-edit-${title.toLowerCase()}`}
                    aria-label={`Edit ${title.toLowerCase()}`}
                >
                    <Pencil size={17} aria-hidden="true" />
                    Edit
                </a>
            </div>
            <dl className="m-0 px-5 py-1">{children}</dl>
        </section>
    );
}

function ReviewRow({
    label,
    value,
    required = false,
    isFile = false,
}: {
    label: string;
    value: string;
    required?: boolean;
    isFile?: boolean;
}) {
    const empty = !value.trim();

    return (
        <div className="grid gap-x-5 gap-y-1 border-t border-[#EEF1F1] py-3.5 first:border-t-transparent md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
            <dt className="text-[15px] text-[#5D7180]">{label}</dt>
            <dd
                className={`m-0 flex items-start gap-2 [overflow-wrap:anywhere] ${empty ? (required ? 'font-bold text-[#C4373C]' : 'font-normal text-[#5D7180]') : 'font-bold text-[#102A43]'}`}
                data-testid={`review-${label.toLowerCase().replaceAll(/[^a-z0-9]+/g, '-')}`}
            >
                {empty && required && (
                    <CircleAlert
                        size={18}
                        strokeWidth={2.2}
                        className="mt-[3px] shrink-0"
                        aria-hidden="true"
                    />
                )}
                {!empty && isFile && (
                    <FileText
                        size={18}
                        className="mt-[3px] shrink-0 text-[#1F6F66]"
                        aria-hidden="true"
                    />
                )}
                <span>
                    {empty
                        ? required
                            ? 'Missing'
                            : 'Not added'
                        : value.trim()}
                </span>
            </dd>
        </div>
    );
}
