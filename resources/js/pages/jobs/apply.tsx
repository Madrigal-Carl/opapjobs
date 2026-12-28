import { Head, Link, router } from '@inertiajs/react';
import {
    Bookmark,
    Check,
    ChevronLeft,
    ChevronRight,
    CircleCheck,
    Info,
    FileText,
    ShieldCheck,
    Sparkles,
    TriangleAlert,
} from 'lucide-react';
import {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
    type ReactNode,
} from 'react';
import { JobNotFound } from '@/components/applicant/job-not-found';
import { ApplicantScope } from '@/components/applicant/applicant-scope';
import { focusApplyField } from '@/components/applicant/apply-field';
import {
    ApplicationStepForm,
    applyCardClass,
    type CoverLetterMode,
} from '@/components/applicant/apply-form';
import { ApplyPageSkeleton } from '@/components/applicant/apply-page-skeleton';
import { ReviewStep } from '@/components/applicant/apply-review';
import {
    isProfileDocument,
    type SupportingDocument,
} from '@/components/applicant/required-document-uploads';
import { ResultDialog } from '@/components/system/result-dialog';
import { useApplications } from '@/contexts/applications-context';
import { useApplicantProfile } from '@/contexts/applicant-profile-context';
import {
    getJobQuestions,
    requiredJobQuestions,
} from '@/data/application-questions';
import {
    advanceStep,
    clearApplicationDraft,
    newDraftRecord,
    readApplicationDraft,
    writeApplicationDraft,
    type ApplicationDraftRecord,
} from '@/data/application-draft-store';
import { countLabel } from '@/data/applicant-profile';
import { overallMatchMeta } from '@/data/match-analysis';
import { experienceMatch } from '@/lib/experience-match';
import { toApplyJob } from '@/lib/public-catalog';
import { getNameInitials } from '@/lib/name-initials';
import { applications } from '@/routes';
import {
    index as jobsIndex,
    show as jobsShow,
    submit as submitJob,
} from '@/routes/jobs';
import {
    APPLICATION_STEPS,
    missingRequiredAnswers,
    type ApplicationAnswer,
    type ApplicationStep,
    type MatchCategory,
} from '@/types/application-draft';
import type { Job, JobQuestion } from '@/types/job';
import type { PublicJobPostDetail } from '@/types/public-catalog';
import { Button } from '@/components/ui/button';

type DemoMatch = {
    overall: number;
    categories: MatchCategory[];
    /** Label and value pairs, e.g. `['Education', '63%']`. */
    strengths: [string, string][];
    gaps: [string, string][];
};

/**
 * shortcut: fixed demo guidance until live match assessment is connected.
 * Only the Experience bar and line are real (see withExperience).
 */
const DEMO_MATCH: DemoMatch = {
    overall: 31.2,
    categories: [
        { label: 'Education', score: 63.3 },
        { label: 'Experience', score: 30 },
        { label: 'Skills', score: 0 },
        { label: 'Certifications', score: 25 },
        { label: 'Languages', score: 40 },
        { label: 'Availability & location', score: 30 },
        { label: 'Career path', score: 30 },
    ],
    strengths: [
        ['Education', '63%'],
        ['Languages', '40%'],
    ],
    gaps: [
        ['Skills', '0%'],
        ['Certifications', '25%'],
        ['Qualification', 'Higher level'],
    ],
};

/** The demo match with the applicant's real experience against the job's minimum. */
function withExperience(
    match: DemoMatch,
    months: number,
    minYears: number | null,
): DemoMatch {
    const experience = experienceMatch(months, minYears);

    return {
        ...match,
        categories: match.categories.map((category) =>
            category.label === 'Experience'
                ? { ...category, score: experience.score }
                : category,
        ),
        strengths: experience.met
            ? [...match.strengths, experience.line]
            : match.strengths,
        gaps: experience.met ? match.gaps : [experience.line, ...match.gaps],
    };
}

/** The bar that closes each step card. */
const actionBarClass =
    'flex flex-col-reverse items-stretch gap-3 border-t border-[#E7ECEC] pt-6 md:flex-row md:items-center';

type JobApplyProps = {
    jobId: string;
    applicantId: string;
    /** `null` when the applicant may not see the job post. */
    jobPost: PublicJobPostDetail | null;
    questions?: JobQuestion[];
    /** Months the applicant has worked, for the match step. */
    experienceMonths?: number;
};

/**
 * Match guidance, documents, optional employer questions, then review.
 *
 * Answers are kept per listing in localStorage as they are typed, so a
 * refresh restores the latest input rather than losing the application. The
 * draft is cleared the moment a submission is recorded.
 */
export default function JobApply(props: JobApplyProps) {
    return (
        <ApplicantScope>
            <JobApplyBody
                key={`${props.applicantId}:${props.jobId}`}
                {...props}
            />
        </ApplicantScope>
    );
}

function JobApplyBody({
    jobId,
    applicantId,
    jobPost,
    questions: jobQuestions,
    experienceMonths = 0,
}: JobApplyProps) {
    const { markApplied, toggleSaved, isSaved, isApplied } = useApplications();
    const { profile } = useApplicantProfile();
    const draftKey = `${applicantId}:${jobId}`;

    const job = useMemo(
        () => (jobPost ? toApplyJob(jobPost, jobQuestions ?? []) : undefined),
        [jobPost, jobQuestions],
    );

    // Seeded empty so the server and the client agree on the first frame;
    // any saved answers are read back on the mount tick after that.
    const [draft, setDraft] = useState<ApplicationDraftRecord>(newDraftRecord);
    const [step, setStep] = useState<ApplicationStep>(1);
    const [restored, setRestored] = useState(false);
    const [draftReady, setDraftReady] = useState(false);
    const [blocked, setBlocked] = useState<string[]>([]);
    const [submitted, setSubmitted] = useState(() => isApplied(jobId));
    const [resumeFile, setResumeFile] = useState<File | null>(null);
    const [supportingFiles, setSupportingFiles] = useState<
        Map<string, SupportingDocument>
    >(() => new Map());
    const [processing, setProcessing] = useState(false);
    const [submissionResult, setSubmissionResult] = useState<
        'success' | 'error' | null
    >(null);
    const [submissionErrors, setSubmissionErrors] = useState<
        Record<string, string>
    >({});
    const [coverMode, setCoverMode] = useState<CoverLetterMode>('write');
    const [coverFile, setCoverFile] = useState<File | null>(null);
    const submitting = useRef(false);
    const hasLoadedDraft = useRef(false);
    /** Holds only the default letter; not stored, so a later edit to that letter still counts. */
    const untouchedDraft = useRef<ApplicationDraftRecord | null>(null);
    const columnRef = useRef<HTMLDivElement>(null);
    const hasMovedFocus = useRef(false);
    const pendingField = useRef<string | null>(null);

    const questions = useMemo(() => (job ? getJobQuestions(job) : []), [job]);
    const hasQuestions = questions.length > 0;
    const steps = APPLICATION_STEPS.map((label, index) => ({
        id: (index + 1) as ApplicationStep,
        label,
    })).filter(({ id }) => id !== 3 || hasQuestions);
    const required = useMemo(
        () => (job ? requiredJobQuestions(job) : []),
        [job],
    );

    const hasResume = Boolean(
        draft.resumeId || (draft.uploadedResume?.name && resumeFile),
    );
    const requiredDocuments = jobPost?.requiredDocuments ?? [];
    const missingDocuments = requiredDocuments.filter(
        (name) => !supportingFiles.has(name),
    );
    const documentsReady = hasResume && missingDocuments.length === 0;
    const missingAnswers = missingRequiredAnswers(required, draft.answers);
    const documentOutstanding = [
        ...(hasResume ? [] : ['Choose which resume to send']),
        ...missingDocuments.map((name) => `Upload ${name}`),
    ];
    const answerOutstanding = missingAnswers.length
        ? [`Answer ${countLabel(missingAnswers.length, 'question')}`]
        : [];
    const outstanding = step === 2 ? documentOutstanding : answerOutstanding;
    const reachableStep = Math.min(
        draft.furthestStep,
        !documentsReady ? 2 : missingAnswers.length ? 3 : 4,
    );

    useEffect(() => {
        if (hasLoadedDraft.current) {
            return;
        }
        const stored = readApplicationDraft(draftKey);
        const hasContent = Boolean(
            stored.coverLetter.trim() ||
            stored.resumeId ||
            stored.uploadedResume ||
            Object.keys(stored.answers).length > 0,
        );

        if (stored.uploadedResume && !resumeFile) {
            stored.uploadedResume = { name: '', size: '' };
            setSubmissionErrors({
                resume: 'Please select your resume file again. Your typed answers have been kept.',
            });
        }
        const validStep = Math.min(
            stored.furthestStep === 3 && !hasQuestions
                ? 4
                : stored.furthestStep,
            (!stored.resumeId && !resumeFile) || missingDocuments.length > 0
                ? 2
                : missingRequiredAnswers(required, stored.answers).length
                  ? 3
                  : 4,
        ) as ApplicationStep;
        // A new application starts from the applicant's saved cover letter.
        const loaded = { ...stored, furthestStep: validStep };
        if (!hasContent) {
            loaded.coverLetter = profile.coverLetter;
            untouchedDraft.current = loaded;
        }

        setDraft(loaded);
        setRestored(hasContent);

        /** Reopen at the reached step unless a resume or newly required answer is missing. */
        if (!hasLoadedDraft.current && hasContent && stored.furthestStep > 1) {
            setStep(validStep);
        }

        hasLoadedDraft.current = true;
        setDraftReady(true);
    }, [
        draftKey,
        required,
        hasQuestions,
        resumeFile,
        missingDocuments.length,
        profile.coverLetter,
    ]);

    const isFirstWrite = useRef(true);

    useEffect(() => {
        if (!job || submitted) {
            return;
        }

        // Do not overwrite the saved draft with the initial empty state.
        if (isFirstWrite.current) {
            isFirstWrite.current = false;

            return;
        }

        if (!hasLoadedDraft.current || draft === untouchedDraft.current) {
            return;
        }

        writeApplicationDraft(draftKey, draft);
    }, [draft, job, submitted, draftKey]);

    useEffect(() => {
        if (step === 3 && !hasQuestions) {
            setStep(documentsReady ? 4 : 2);
        }
    }, [step, hasQuestions, documentsReady]);

    /*
     * Swapping steps unmounts whichever button was pressed, which drops focus
     * onto <body> and sends a keyboard user back to the top of the document to
     * reach what just replaced it. The incoming heading takes focus instead.
     * Skipped on the first run so restoring a draft cannot steal focus on
     * load, and after `submitted` as well so the confirmation is announced.
     */
    useEffect(() => {
        if (!hasMovedFocus.current) {
            hasMovedFocus.current = true;

            return;
        }

        columnRef.current
            ?.querySelector<HTMLElement>('.apply-card h2')
            ?.focus();

        if (pendingField.current) {
            focusApplyField(pendingField.current);
            pendingField.current = null;
        }
    }, [step, submitted]);

    const patch = useCallback((next: Partial<ApplicationDraftRecord>) => {
        setDraft((current) => ({
            ...current,
            ...next,
            // A field written from a step ahead advances the stepper.
            furthestStep: next.furthestStep
                ? advanceStep(current.furthestStep, next.furthestStep)
                : current.furthestStep,
        }));
    }, []);

    const answer = useCallback(
        (questionId: string, value: ApplicationAnswer) => {
            setDraft((current) => ({
                ...current,
                answers: { ...current.answers, [questionId]: value },
            }));
        },
        [],
    );

    const goToStep = useCallback((next: ApplicationStep) => {
        setBlocked([]);
        setStep(next);
        setDraft((current) => ({
            ...current,
            furthestStep: advanceStep(current.furthestStep, next),
        }));
    }, []);

    const changeDocument = (name: string, file: SupportingDocument | null) => {
        setSupportingFiles((current) => {
            const next = new Map(current);
            if (file) next.set(name, file);
            else next.delete(name);
            return next;
        });
    };

    if (!job) {
        return <JobNotFound title="This job is no longer available" />;
    }

    if (!draftReady) {
        return (
            <>
                <Head title={`Apply — ${job.title} | OPAP Jobs Abroad`} />
                <ApplyPageSkeleton stepCount={steps.length} />
            </>
        );
    }

    const isClosed = !jobPost?.isAcceptingApplications;

    const startApplication = () => {
        if (!isClosed) {
            goToStep(2);
        }
    };

    /**
     * Reports everything that is missing at once rather than refusing to
     * move on: a disabled button gives an applicant no way to find out why.
     */
    const reviewApplication = () => {
        if (outstanding.length > 0) {
            const firstProblem =
                step === 2
                    ? !hasResume
                        ? 'apply-resume'
                        : `apply-document-${requiredDocuments.indexOf(missingDocuments[0])}`
                    : `question-${missingAnswers[0].id}`;
            setBlocked(outstanding);
            requestAnimationFrame(() => focusApplyField(firstProblem));

            return;
        }

        goToStep(step === 2 && hasQuestions ? 3 : 4);
    };

    const editSection = (id: string) => {
        if (submitting.current) {
            return;
        }
        pendingField.current = id;
        goToStep(
            id === 'apply-resume' ||
                id.startsWith('apply-document-') ||
                id === 'apply-cover-letter' ||
                !hasQuestions
                ? 2
                : 3,
        );
    };

    const submit = () => {
        if (isClosed || submitting.current || submitted) {
            return;
        }
        if (!documentsReady) {
            goToStep(2);
            setBlocked(documentOutstanding);
            return;
        }
        if (missingAnswers.length) {
            goToStep(3);
            setBlocked(answerOutstanding);
            return;
        }
        submitting.current = true;
        setProcessing(true);
        setSubmissionErrors({});
        setSubmissionResult(null);
        router.post(
            submitJob.url(job.id),
            {
                resume_document_id: resumeFile
                    ? null
                    : (draft.resumeId?.replace(/^doc-/, '') ?? null),
                resume: resumeFile,
                cover_letter:
                    coverMode === 'write'
                        ? draft.coverLetter.trim() || null
                        : null,
                cover_letter_file: coverMode === 'upload' ? coverFile : null,
                documents: requiredDocuments.map((name) => {
                    const chosen = supportingFiles.get(name)!;

                    return isProfileDocument(chosen)
                        ? { name, document_id: chosen.id.replace(/^doc-/, '') }
                        : { name, file: chosen };
                }),
                answers: Object.fromEntries(
                    questions.map((question) => [
                        question.id,
                        typeof draft.answers[question.id] === 'string'
                            ? draft.answers[question.id]
                            : '',
                    ]),
                ),
            },
            {
                preserveScroll: true,
                onSuccess: (page) => {
                    if (
                        String(page.props.jobId) !== job.id ||
                        !page.props.submittedApplicationId
                    ) {
                        setSubmissionErrors({
                            application:
                                'Submission could not be confirmed. Your draft is still saved.',
                        });
                        setSubmissionResult('error');
                        return;
                    }
                    markApplied(job.id);
                    clearApplicationDraft(draftKey);
                    setSubmitted(true);
                    setSubmissionResult('success');
                    setResumeFile(null);
                    setSupportingFiles(new Map());
                    setCoverFile(null);
                },
                onError: (errors) => {
                    setSubmissionErrors(errors);
                    setSubmissionResult('error');
                    if (
                        errors.resume ||
                        Object.keys(errors).some((key) =>
                            key.startsWith('documents'),
                        ) ||
                        errors.resume_document_id ||
                        errors.cover_letter ||
                        errors.cover_letter_file
                    ) {
                        goToStep(2);
                    } else if (
                        Object.keys(errors).some((key) =>
                            key.startsWith('answers'),
                        )
                    ) {
                        setStep(hasQuestions ? 3 : 2);
                    }
                    setBlocked(Object.values(errors));
                },
                onNetworkError: () => {
                    setSubmissionErrors({
                        application:
                            'The connection was interrupted, so we couldn’t confirm submission. Your draft has been kept. Check My Jobs before retrying.',
                    });
                    setSubmissionResult('error');
                    return false;
                },
                onHttpException: (response) => {
                    setSubmissionErrors({
                        application:
                            response.status === 419
                                ? 'Your session expired. Refresh this page and sign in again. Your typed answers are saved, but you’ll need to select files again.'
                                : 'We couldn’t confirm submission. Your draft and selected files have been kept. Check My Jobs before trying again.',
                    });
                    setSubmissionResult('error');
                    return false;
                },
                onFinish: () => {
                    submitting.current = false;
                    setProcessing(false);
                },
            },
        );
    };

    const startOver = () => {
        const fresh = {
            ...newDraftRecord(),
            coverLetter: profile.coverLetter,
        };

        untouchedDraft.current = fresh;
        setDraft(fresh);
        writeApplicationDraft(draftKey, newDraftRecord());
        setRestored(false);
        setBlocked([]);
        setSubmitted(false);
        setResumeFile(null);
        setSupportingFiles(new Map());
        setCoverFile(null);
        setCoverMode('write');
        setSubmissionErrors({});
        setStep(1);
    };

    const coverFileName =
        coverMode === 'upload' ? (coverFile?.name ?? '') : undefined;
    const backStep = (
        step === 4 && !hasQuestions ? 2 : step - 1
    ) as ApplicationStep;
    const answeredRequired = required.length - missingAnswers.length;
    const railRows: RailRow[] = [
        {
            label: 'AI match',
            at: 1,
            done: step > 1 || submitted,
            doneNote: 'Checked',
            todoNote: 'Not checked',
        },
        {
            label: 'Resume',
            at: 2,
            done: hasResume || submitted,
            doneNote: 'Added',
            todoNote: 'Needed',
        },
        ...requiredDocuments.map((name) => ({
            label: name,
            at: 2,
            done: supportingFiles.has(name) || submitted,
            doneNote: 'Added',
            todoNote: 'Needed',
        })),
        ...(hasQuestions
            ? [
                  {
                      label: 'Questions',
                      at: 3,
                      done:
                          submitted ||
                          (missingAnswers.length === 0 &&
                              (step >= 3 || draft.furthestStep >= 3)),
                      doneNote: required.length
                          ? `${answeredRequired} of ${required.length} required`
                          : 'Optional',
                      todoNote: required.length
                          ? `${missingAnswers.length} required`
                          : 'Optional',
                  },
              ]
            : []),
        {
            label: 'Review and send',
            at: 4,
            done: submitted,
            doneNote: 'Sent',
            todoNote: 'Last step',
        },
    ];

    const actionBar = (
        <footer className={actionBarClass}>
            <Button
                variant="outline"
                size="xl"
                type="button"
                onClick={() => goToStep(backStep)}
                data-testid="button-apply-back"
                disabled={processing}
            >
                <ChevronLeft size={20} strokeWidth={2.4} aria-hidden="true" />
                Back
            </Button>
            <span className="max-md:hidden md:flex-1" />
            {step === 4 ? (
                <Button
                    variant="primary"
                    size="xl"
                    className="disabled:bg-[#E7ECEC] disabled:text-[#5D7180] disabled:opacity-100"
                    type="button"
                    onClick={submit}
                    disabled={
                        isClosed ||
                        processing ||
                        !documentsReady ||
                        missingAnswers.length > 0
                    }
                    data-testid="button-apply-submit"
                >
                    {processing ? 'Sending…' : 'Send application'}
                    {!processing && (
                        <ChevronRight
                            size={20}
                            strokeWidth={2.4}
                            aria-hidden="true"
                        />
                    )}
                </Button>
            ) : (
                <Button
                    variant="primary"
                    size="xl"
                    className="disabled:bg-[#E7ECEC] disabled:text-[#5D7180] disabled:opacity-100"
                    type="button"
                    onClick={reviewApplication}
                    disabled={isClosed || processing}
                    data-testid={`button-apply-next-${step}`}
                >
                    Continue
                    <ChevronRight
                        size={20}
                        strokeWidth={2.4}
                        aria-hidden="true"
                    />
                </Button>
            )}
        </footer>
    );

    return (
        <>
            <Head title={`Apply — ${job.title} | OPAP Jobs Abroad`} />
            <ResultDialog
                open={submissionResult !== null}
                onOpenChange={(open) => {
                    if (!open) {
                        setSubmissionResult(null);
                    }
                }}
                variant={submissionResult ?? 'success'}
                title={
                    submissionResult === 'success'
                        ? 'Application submitted'
                        : 'Application needs your attention'
                }
                description={
                    submissionResult === 'success'
                        ? `Your application for ${job.title} with ${job.agency} has been submitted. You can track it in My Jobs.`
                        : Object.values(submissionErrors).join(' ')
                }
                closeLabel={
                    submissionResult === 'success'
                        ? 'View confirmation'
                        : 'Review application'
                }
                onCloseAutoFocus={(event) => {
                    event.preventDefault();
                    columnRef.current
                        ?.querySelector<HTMLElement>('.apply-card h2')
                        ?.focus();
                }}
            />

            <div className="mx-auto box-border flex max-w-[1104px] flex-col gap-6 px-[clamp(16px,4vw,32px)] pt-4 pb-[72px] text-[#17334B]">
                <div className="flex flex-col gap-3">
                    <Link
                        href={jobsShow.url(job.id)}
                        className="inline-flex min-h-11 items-center gap-1 self-start text-[15px] font-bold text-[#1F6F66] no-underline hover:text-[#102A43]"
                    >
                        <ChevronLeft
                            size={18}
                            strokeWidth={2.2}
                            aria-hidden="true"
                        />
                        Back to job
                    </Link>
                    <section
                        aria-label="Job and progress"
                        className="flex flex-col gap-6 rounded-lg border border-[#DBE3E5] bg-white px-4 py-5 md:px-8 md:py-7"
                    >
                        <div className="flex items-center gap-4">
                            <div
                                aria-hidden="true"
                                className="grid size-12 shrink-0 place-items-center rounded-lg bg-[#F3F7F5] font-serif text-xl font-extrabold text-[#102A43] md:size-16"
                            >
                                {getNameInitials(job.agency)}
                            </div>
                            <div className="flex min-w-0 flex-col gap-1">
                                <p className="m-0 text-[13px] font-bold tracking-[.08em] text-[#5D7180] uppercase">
                                    Applying for
                                </p>
                                <h1 className="m-0 font-serif text-[22px] leading-[1.15] font-extrabold tracking-[-0.03em] text-[#102A43] md:text-[30px]">
                                    {job.title}
                                </h1>
                                <p className="m-0 flex flex-wrap items-center gap-x-4 gap-y-1 text-[15px] text-[#5D7180]">
                                    <span className="inline-flex items-center gap-1.5 font-bold text-[#1F6F66]">
                                        {job.poeaLicenseNo && (
                                            <FileText
                                                size={17}
                                                aria-hidden="true"
                                            />
                                        )}
                                        {job.agency}
                                    </span>
                                    <span>{job.location}</span>
                                    <span className="font-bold text-[#17334B]">
                                        {job.salary}
                                    </span>
                                </p>
                            </div>
                        </div>

                        <ol
                            className="m-0 grid list-none gap-2 p-0 max-md:hidden"
                            style={{
                                gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))`,
                            }}
                            aria-label="Application steps"
                        >
                            {steps.map(({ id: number, label: name }, index) => {
                                const isCurrent = number === step && !submitted;
                                const isDone = number < step || submitted;

                                return (
                                    <li
                                        key={name}
                                        className="flex flex-col gap-2.5"
                                    >
                                        <span
                                            aria-hidden="true"
                                            className={`h-1.5 rounded-full ${isDone ? 'bg-[#379F9A]' : isCurrent ? 'bg-[#F3B344]' : 'bg-[#E7ECEC]'}`}
                                        />
                                        <button
                                            type="button"
                                            className={`flex items-center gap-2.5 self-start rounded-md text-left text-[15px]! enabled:cursor-pointer enabled:hover:underline ${isCurrent ? 'font-bold! text-[#102A43]' : isDone ? 'font-medium! text-[#102A43]' : 'font-medium! text-[#5D7180]'}`}
                                            disabled={
                                                isCurrent ||
                                                submitted ||
                                                processing ||
                                                number > reachableStep ||
                                                (isClosed && number > step)
                                            }
                                            aria-label={`Step ${index + 1}: ${name}${isDone ? ', done' : ''}`}
                                            aria-current={
                                                isCurrent ? 'step' : undefined
                                            }
                                            onClick={() => {
                                                if (number <= reachableStep) {
                                                    goToStep(number);
                                                }
                                            }}
                                            data-testid={`apply-step-${number}`}
                                        >
                                            <span
                                                aria-hidden="true"
                                                className={`box-border grid size-7 shrink-0 place-items-center rounded-full border-2 text-[13px] font-bold ${isDone ? 'border-[#379F9A] bg-[#379F9A] text-white' : isCurrent ? 'border-[#102A43] bg-[#102A43] text-white' : 'border-[#C9D3D6] bg-white text-[#5D7180]'}`}
                                            >
                                                {isDone ? (
                                                    <Check
                                                        size={14}
                                                        strokeWidth={3}
                                                    />
                                                ) : (
                                                    index + 1
                                                )}
                                            </span>
                                            {name}
                                        </button>
                                    </li>
                                );
                            })}
                        </ol>

                        <div className="flex flex-col gap-2.5 md:hidden">
                            <p className="m-0 flex items-baseline justify-between gap-3">
                                <span className="text-[17px] font-bold text-[#102A43]">
                                    {submitted
                                        ? 'Sent'
                                        : APPLICATION_STEPS[step - 1]}
                                </span>
                                <span className="text-sm text-[#5D7180]">
                                    Step{' '}
                                    {submitted
                                        ? steps.length
                                        : steps.findIndex(
                                              ({ id }) => id === step,
                                          ) + 1}{' '}
                                    of {steps.length}
                                </span>
                            </p>
                            <div
                                aria-hidden="true"
                                className="grid gap-1.5"
                                style={{
                                    gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))`,
                                }}
                            >
                                {steps.map(({ id }) => (
                                    <span
                                        key={id}
                                        className={`h-1.5 rounded-full ${id < step || submitted ? 'bg-[#379F9A]' : id === step ? 'bg-[#F3B344]' : 'bg-[#E7ECEC]'}`}
                                    />
                                ))}
                            </div>
                        </div>
                    </section>
                </div>

                <div className="flex flex-wrap items-start gap-6">
                    <div
                        ref={columnRef}
                        className="flex min-w-0 flex-[999_1_560px] flex-col gap-4"
                    >
                        {isClosed && (
                            <p
                                className="m-0 flex items-center gap-2.5 rounded-lg bg-[#FDF5E3] px-5 py-4 font-bold text-[#8A5A0A]"
                                role="status"
                                data-testid="status-apply-closed"
                            >
                                <TriangleAlert size={18} aria-hidden="true" />
                                This job is closed. It no longer takes
                                applications.
                            </p>
                        )}

                        {restored && !submitted && step > 1 && (
                            <p
                                className="m-0 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg bg-[#F3F7F5] px-5 py-3 text-[15px] text-[#17334B]"
                                role="status"
                                data-testid="status-apply-restored"
                            >
                                <Info
                                    size={18}
                                    className="shrink-0 text-[#1F6F66]"
                                    aria-hidden="true"
                                />
                                <span className="flex-1">
                                    We kept your answers. Nothing was sent.
                                </span>
                                <button
                                    type="button"
                                    onClick={startOver}
                                    disabled={processing}
                                    className="min-h-11 font-bold! text-[#1F6F66] hover:text-[#102A43]"
                                    data-testid="button-apply-start-over"
                                >
                                    Start over
                                </button>
                            </p>
                        )}

                        {submitted ? (
                            <SubmittedCard
                                job={job}
                                contact={profile.phone || profile.email}
                            />
                        ) : (
                            <>
                                {Object.keys(submissionErrors).length > 0 && (
                                    <div
                                        className="flex flex-col gap-1 rounded-lg bg-[#FCEDEC] px-5 py-4 font-bold text-[#8F2A2E]"
                                        role="alert"
                                        data-testid="status-apply-submit-errors"
                                    >
                                        {Object.entries(submissionErrors).map(
                                            ([field, message]) => (
                                                <p key={field} className="m-0">
                                                    {message}
                                                </p>
                                            ),
                                        )}
                                    </div>
                                )}
                                {step === 1 && (
                                    <MatchStep
                                        match={withExperience(
                                            DEMO_MATCH,
                                            experienceMonths,
                                            jobPost?.minExperienceYears ?? null,
                                        )}
                                    >
                                        <footer className={actionBarClass}>
                                            <button
                                                type="button"
                                                aria-label="Save match"
                                                aria-pressed={isSaved(job.id)}
                                                onClick={() =>
                                                    toggleSaved(job.id)
                                                }
                                                className="inline-flex h-14 items-center justify-center gap-2 rounded-lg border-2 border-[#183B56] bg-white px-6 text-[17px]! font-bold! text-[#183B56] hover:bg-[#F3F7F5] md:w-14 md:shrink-0 md:border-0 md:bg-transparent md:px-0"
                                                data-testid="button-apply-save-match"
                                            >
                                                <Bookmark
                                                    className="size-5 md:size-[26px]"
                                                    fill={
                                                        isSaved(job.id)
                                                            ? 'currentColor'
                                                            : 'none'
                                                    }
                                                    aria-hidden="true"
                                                />
                                                <span className="md:hidden">
                                                    {isSaved(job.id)
                                                        ? 'Match saved'
                                                        : 'Save match'}
                                                </span>
                                            </button>
                                            <span className="max-md:hidden md:flex-1" />
                                            <Button
                                                variant="primary"
                                                size="xl"
                                                className="disabled:bg-[#E7ECEC] disabled:text-[#5D7180] disabled:opacity-100"
                                                type="button"
                                                onClick={startApplication}
                                                disabled={isClosed}
                                                data-testid="button-apply-next-1"
                                            >
                                                Start application
                                                <ChevronRight
                                                    size={20}
                                                    strokeWidth={2.4}
                                                    aria-hidden="true"
                                                />
                                            </Button>
                                        </footer>
                                    </MatchStep>
                                )}

                                {(step === 2 || step === 3) && (
                                    <ApplicationStepForm
                                        step={step}
                                        agency={job.agency}
                                        draft={draft}
                                        questions={questions}
                                        documents={profile.documents}
                                        blocked={blocked}
                                        onPatch={patch}
                                        onAnswer={answer}
                                        onFileChange={setResumeFile}
                                        requiredDocuments={requiredDocuments}
                                        supportingFiles={supportingFiles}
                                        onDocumentChange={changeDocument}
                                        coverMode={coverMode}
                                        onCoverModeChange={setCoverMode}
                                        coverFile={coverFile}
                                        onCoverFileChange={setCoverFile}
                                    >
                                        {actionBar}
                                    </ApplicationStepForm>
                                )}

                                {step === 4 && (
                                    <ReviewStep
                                        draft={draft}
                                        questions={questions}
                                        documents={profile.documents}
                                        onEditSection={editSection}
                                        requiredDocuments={requiredDocuments}
                                        supportingFiles={supportingFiles}
                                        coverFileName={coverFileName}
                                    >
                                        {actionBar}
                                    </ReviewStep>
                                )}
                            </>
                        )}
                    </div>

                    <ApplyRail
                        job={job}
                        rows={railRows}
                        step={submitted ? 5 : step}
                    />
                </div>
            </div>
        </>
    );
}

function SubmittedCard({ job, contact }: { job: Job; contact: string }) {
    const stages = ['Sent', 'Reviewed', 'Shortlisted', 'Interview', 'Endorsed'];

    return (
        <section
            aria-labelledby="apply-sent-title"
            className="apply-card box-border flex min-w-0 flex-col items-center gap-5 rounded-lg border border-[#DBE3E5] bg-white px-4 py-8 text-center md:px-8 md:py-12"
        >
            <span
                aria-hidden="true"
                className="grid size-[72px] place-items-center rounded-full bg-[#D9EEEB] text-[#1F6F66]"
            >
                <Check size={36} strokeWidth={2.6} />
            </span>
            <div className="flex flex-col gap-2">
                <h2
                    id="apply-sent-title"
                    tabIndex={-1}
                    className="m-0 font-serif text-[28px] font-extrabold tracking-[-0.03em] text-[#102A43] outline-none md:text-[34px]"
                >
                    Application sent
                </h2>
                <p className="m-0 text-[17px] text-[#17334B]">
                    {job.agency} will review it and contact you at {contact}.
                </p>
            </div>
            <div className="mx-auto mt-2 flex w-full max-w-[560px] flex-col gap-3 self-stretch text-left">
                <p className="m-0 text-sm font-bold tracking-[.08em] text-[#5D7180] uppercase">
                    What&apos;s next
                </p>
                <ol
                    aria-label="Application progress: Sent"
                    className="m-0 grid list-none grid-cols-1 gap-2.5 p-0 md:grid-cols-5 md:gap-1.5"
                >
                    {stages.map((label, index) => (
                        <li
                            key={label}
                            className="flex items-center gap-3 md:flex-col md:items-stretch md:gap-2"
                        >
                            <span
                                aria-hidden="true"
                                className={`h-1.5 w-10 shrink-0 rounded-full md:w-auto ${index === 0 ? 'bg-[#379F9A]' : 'bg-[#E7ECEC]'}`}
                            />
                            <span
                                className={`text-base md:text-sm ${index === 0 ? 'font-bold text-[#102A43]' : 'font-medium text-[#5D7180]'}`}
                            >
                                {label}
                            </span>
                        </li>
                    ))}
                </ol>
            </div>
            <div className="mt-2 flex flex-col gap-3 self-stretch md:flex-row md:self-center">
                <Button asChild variant="primary" size="xl">
                    <Link href={applications.url()}>
                        Track in My Jobs
                        <ChevronRight
                            size={20}
                            strokeWidth={2.4}
                            aria-hidden="true"
                        />
                    </Link>
                </Button>
                <Button asChild variant="outline" size="xl">
                    <a href={jobsIndex.url()}>Browse jobs</a>
                </Button>
            </div>
        </section>
    );
}

function MatchStep({
    match,
    children,
}: {
    match: DemoMatch;
    /** The step's action bar, closing the card. */
    children?: ReactNode;
}) {
    const meta = overallMatchMeta(match.overall);
    const score = Math.round(match.overall);
    const met = match.categories.filter(
        (category) => category.score >= 70,
    ).length;
    const tile = (
        title: string,
        items: [string, string][],
        tone: 'strength' | 'gap',
    ) => (
        <section
            className={`flex flex-col gap-3 rounded-lg p-5 ${tone === 'strength' ? 'bg-[#F3F7F5]' : 'bg-[#FDF5E3]'}`}
        >
            <h3 className="m-0 flex items-center gap-2 font-serif text-lg font-bold text-[#102A43]">
                {tone === 'strength' ? (
                    <CircleCheck
                        size={20}
                        strokeWidth={2.2}
                        className="text-[#379F9A]"
                        aria-hidden="true"
                    />
                ) : (
                    <Info
                        size={20}
                        strokeWidth={2.2}
                        className="text-[#A86A0C]"
                        aria-hidden="true"
                    />
                )}
                {title}
            </h3>
            <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
                {items.map(([label, value]) => (
                    <li
                        key={label}
                        className="flex justify-between gap-3 text-base"
                    >
                        <span className="shrink-0">{label}</span>
                        <b className="min-w-0 text-right text-[#102A43]">
                            {value}
                        </b>
                    </li>
                ))}
            </ul>
        </section>
    );

    return (
        <section aria-labelledby="match-title" className={applyCardClass}>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-5">
                <div
                    role="img"
                    aria-label={`Match score ${score} percent`}
                    className="grid size-[104px] shrink-0 place-items-center rounded-full md:size-32"
                    style={{
                        background: `conic-gradient(#379F9A ${match.overall * 3.6}deg, #E7ECEC 0deg)`,
                    }}
                    data-testid="match-overall-score"
                >
                    <div className="grid size-[84px] place-items-center rounded-full bg-white md:size-[104px]">
                        <span className="font-serif text-[28px] font-extrabold tracking-[-0.03em] text-[#102A43] md:text-[34px]">
                            {score}%
                        </span>
                    </div>
                </div>
                <div className="flex flex-[1_1_240px] flex-col gap-2">
                    <span className="inline-flex items-center gap-1.5 self-start rounded-full bg-[#D9EEEB] px-3 py-1.5 text-[13px] font-bold text-[#1F6F66]">
                        <Sparkles size={15} aria-hidden="true" />
                        AI match
                    </span>
                    <h2
                        id="match-title"
                        tabIndex={-1}
                        className="m-0 font-serif text-[26px] leading-[1.15] font-extrabold tracking-[-0.03em] text-[#102A43] outline-none md:text-[32px]"
                    >
                        {meta.label}
                    </h2>
                    <p className="m-0 text-[17px] text-[#17334B]">
                        {met} of {match.categories.length} requirements met
                    </p>
                    <p className="m-0 flex items-center gap-2 text-[15px] text-[#5D7180]">
                        <Info
                            size={17}
                            className="shrink-0"
                            aria-hidden="true"
                        />
                        Guidance only. The agency decides.
                    </p>
                </div>
            </div>

            <section
                aria-labelledby="match-breakdown-title"
                className="flex flex-col gap-4 border-t border-[#E7ECEC] pt-7"
            >
                <h3
                    id="match-breakdown-title"
                    className="m-0 font-serif text-[19px] font-bold text-[#102A43]"
                >
                    By requirement
                </h3>
                <ul className="m-0 flex list-none flex-col gap-3.5 p-0">
                    {match.categories.map((category) => {
                        const value = Math.round(category.score);

                        return (
                            <li
                                key={category.label}
                                className="flex flex-col gap-2"
                            >
                                <span className="flex justify-between gap-3 text-base">
                                    <span className="text-[#17334B]">
                                        {category.label}
                                    </span>
                                    <b className="text-[#102A43]">{value}%</b>
                                </span>
                                <span
                                    role="img"
                                    aria-label={`${category.label} ${value} percent`}
                                    className="block h-2 overflow-hidden rounded-full bg-[#E7ECEC]"
                                >
                                    <span
                                        className={`block h-full rounded-full ${value >= 60 ? 'bg-[#379F9A]' : 'bg-[#F3B344]'}`}
                                        style={{ width: `${value}%` }}
                                    />
                                </span>
                            </li>
                        );
                    })}
                </ul>
            </section>

            <div className="grid grid-cols-[repeat(auto-fit,minmax(260px,1fr))] gap-4">
                {tile('Strengths', match.strengths, 'strength')}
                {tile('To prepare', match.gaps, 'gap')}
            </div>
            {children}
        </section>
    );
}

type RailRow = {
    label: string;
    /** The step this item belongs to. */
    at: number;
    done: boolean;
    doneNote: string;
    todoNote: string;
};

function ApplyRail({
    job,
    rows,
    step,
}: {
    job: Job;
    rows: RailRow[];
    /** The current step, or 5 once sent. */
    step: number;
}) {
    const facts = [
        ['Salary', job.salary],
        ['Location', job.location],
        ...(job.contractDuration
            ? [
                  [
                      'Contract',
                      job.contractDuration === 'fixed'
                          ? 'Fixed term'
                          : job.contractDuration === 'seasonal'
                            ? 'Seasonal'
                            : 'Permanent',
                  ],
              ]
            : []),
        ['Slots', countLabel(job.quantity, 'position')],
    ];

    return (
        <aside
            aria-label="Your application"
            className="flex min-w-0 flex-[1_1_300px] flex-col gap-4 max-md:hidden"
        >
            <section className="flex flex-col gap-4 rounded-lg border border-[#DBE3E5] bg-white p-6">
                <h2 className="m-0 font-serif text-[19px] font-bold text-[#102A43]">
                    Your application
                </h2>
                <ul className="m-0 flex list-none flex-col p-0">
                    {rows.map((row, index) => {
                        const current = row.at === step && !row.done;

                        return (
                            <li
                                key={row.label}
                                className={`flex items-center gap-3 py-3 ${index === 0 ? '' : 'border-t border-[#EEF1F1]'}`}
                            >
                                <span
                                    aria-hidden="true"
                                    className={`box-border grid size-7 shrink-0 place-items-center rounded-full border-2 text-white ${row.done ? 'border-[#379F9A] bg-[#379F9A]' : current ? 'border-[#F3B344] bg-white' : 'border-[#C9D3D6] bg-white'}`}
                                >
                                    {row.done && (
                                        <Check size={14} strokeWidth={3} />
                                    )}
                                </span>
                                <span className="flex min-w-0 flex-1 flex-col">
                                    <span
                                        className={`text-[#102A43] ${current ? 'font-bold' : 'font-medium'}`}
                                    >
                                        {row.label}
                                    </span>
                                    <span
                                        className={`text-sm ${current ? 'text-[#A86A0C]' : 'text-[#5D7180]'}`}
                                    >
                                        {row.done ? row.doneNote : row.todoNote}
                                    </span>
                                </span>
                            </li>
                        );
                    })}
                </ul>
                <p className="m-0 flex items-center gap-2 text-sm text-[#5D7180]">
                    <svg
                        width="16"
                        height="16"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                    >
                        <path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z" />
                        <path d="m9 14 2 2 4-4" />
                    </svg>
                    Saved on this device
                </p>
            </section>

            <section className="flex flex-col gap-2 rounded-lg border border-[#DBE3E5] bg-white p-6">
                <h2 className="m-0 mb-1 font-serif text-[19px] font-bold text-[#102A43]">
                    The role
                </h2>
                <dl className="m-0 flex flex-col">
                    {facts.map(([label, value]) => (
                        <div
                            key={label}
                            className="flex justify-between gap-3 border-b border-[#EEF1F1] py-2.5 text-[15px] last:border-b-transparent"
                        >
                            <dt className="text-[#5D7180]">{label}</dt>
                            <dd className="m-0 text-right font-bold text-[#102A43]">
                                {value}
                            </dd>
                        </div>
                    ))}
                </dl>
            </section>

            {job.poeaLicenseNo && (
                <section className="flex gap-3 rounded-lg bg-[#F3F7F5] px-6 py-5">
                    <ShieldCheck
                        size={24}
                        className="mt-px shrink-0 text-[#1F6F66]"
                        aria-hidden="true"
                    />
                    <div className="flex flex-col gap-0.5">
                        <p className="m-0 font-bold text-[#102A43]">
                            Agency licence on file
                        </p>
                        <p className="m-0 text-[15px] text-[#17334B]">
                            {job.agency}
                        </p>
                        <p className="m-0 text-sm text-[#5D7180]">
                            POEA license {job.poeaLicenseNo}
                        </p>
                    </div>
                </section>
            )}
        </aside>
    );
}
