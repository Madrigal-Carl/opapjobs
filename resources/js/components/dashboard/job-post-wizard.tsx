import { Head, Link, router } from '@inertiajs/react';
import { zodResolver } from '@hookform/resolvers/zod';
import {
    ChevronLeft,
    ChevronRight,
    BriefcaseBusiness,
    Check,
    CircleAlert,
    CircleHelp,
    ClipboardCheck,
    Flame,
    Phone,
    type LucideIcon,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useForm, type FieldErrors, type PathValue } from 'react-hook-form';
import { toast } from 'sonner';
import { JobPostDocumentsField } from '@/components/dashboard/job-post-documents-field';
import { JobLocationCombobox } from '@/components/dashboard/job-location-combobox';
import { JobPostPreviewDialog } from '@/components/dashboard/job-post-preview-dialog';
import { JobPostQuestionsField } from '@/components/dashboard/job-post-questions-field';
import { DashboardPage } from '@/components/dashboard/page';
import { PageHeader } from '@/components/dashboard/page-header';
import { StepBar } from '@/components/dashboard/step-bar';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { LanguageChipsField } from '@/components/ui/language-chips-field';
import { NumberStepper } from '@/components/ui/number-stepper';
import { PhoneField } from '@/components/ui/phone-field';
import { RichTextEditor } from '@/components/ui/rich-text-editor';
import { SegmentedControl } from '@/components/ui/segmented-control';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import {
    CONTRACT_LABELS,
    EDUCATION_LABELS,
    GENDER_LABELS,
} from '@/data/job-attributes';
import {
    emptyJobForm,
    createJobFormSchema,
    serverErrorField,
    toJobPostPayload,
    fromJobPostPayload,
    type JobPostFormProps,
    type JobForm,
} from '@/data/job-form';
import { buildJobPostPreview } from '@/data/job-post-preview';
import { useJobPostDuplicates } from '@/hooks/use-job-post-duplicates';
import { flashServerToast } from '@/hooks/use-flash-toast';
import { cn } from '@/lib/utils';
import { jobs } from '@/routes/dashboard';
import {
    store as storeJobPost,
    update as updateJobPost,
} from '@/routes/dashboard/jobs';
import type { ContractDuration, GenderRequirement } from '@/types/job';

const inputClass =
    'h-11 min-w-0 border-[#DBE3E5] px-3 py-0 text-[15px]! text-[#17334B] focus-visible:ring-2 focus-visible:ring-[var(--teal)]/40 aria-invalid:border-destructive aria-invalid:focus:border-destructive aria-invalid:focus-visible:ring-destructive/20';
const selectClass =
    'h-11! w-full min-w-0 border-[#DBE3E5] bg-white text-[15px] text-[#17334B] focus-visible:ring-2 focus-visible:ring-[var(--teal)]/40';
const labelClass = 'text-[13px] font-semibold text-[#17334B]';
const hintClass = 'text-xs leading-relaxed text-[#5D7180]';

type FormStep = {
    step: number;
    id: string;
    title: string;
    description: string;
    icon: LucideIcon;
    optional?: boolean;
    fields: (keyof JobForm)[];
};

const FORM_STEPS: FormStep[] = [
    {
        step: 1,
        id: 'job-section-details',
        title: 'Job details',
        description: 'What the role is, where it is based and what it pays.',
        icon: BriefcaseBusiness,
        fields: [
            'postingType',
            'jobOrderNumber',
            'employerId',
            'title',
            'categoryId',
            'subcategoryId',
            'location',
            'quantity',
            'contractDuration',
            'salaryCurrency',
            'salaryMin',
            'salaryMax',
            'closingDate',
            'description',
            'urgent',
        ],
    },
    {
        step: 2,
        id: 'job-section-requirements',
        title: 'Requirements',
        description: 'Qualifications, languages and documents candidates need.',
        icon: ClipboardCheck,
        fields: [
            'education',
            'minExperienceYears',
            'maxExperienceYears',
            'gender',
            'languages',
            'requiredDocuments',
            'otherRequirements',
            'applyInstructions',
        ],
    },
    {
        step: 3,
        id: 'job-section-screening',
        title: 'Screening questions',
        description:
            'Pre-screen candidates with a few questions at application time.',
        icon: CircleHelp,
        optional: true,
        fields: ['questions'],
    },
    {
        step: 4,
        id: 'job-section-contact',
        title: 'Contact',
        description: 'Who applicants should reach about this vacancy.',
        icon: Phone,
        optional: true,
        fields: ['contactName', 'contactEmail', 'contactPhone'],
    },
];

const STEP_TIPS: [string, string][] = [
    [
        'Write for applicants',
        'Lead the description with the duties, the shift pattern and what the employer provides.',
    ],
    [
        'Only ask for what you need',
        'Every required document shows on the job page as something to prepare.',
    ],
    [
        'Keep it short',
        '3 to 5 questions is enough. Yes / No questions with an expected answer are quickest to review.',
    ],
    [
        'Who answers questions?',
        'If you leave this blank, the Agency’s main contact details are shown.',
    ],
];

/** Fields whose validity depends on another field's value (cross-field zod rules). */
const DEPENDENT_FIELDS: Partial<Record<keyof JobForm, (keyof JobForm)[]>> = {
    postingType: ['jobOrderNumber'],
    categoryId: ['subcategoryId'],
    salaryCurrency: ['salaryMin', 'salaryMax'],
    salaryMin: ['salaryMax', 'salaryCurrency'],
    salaryMax: ['salaryCurrency'],
    minExperienceYears: ['maxExperienceYears'],
};

type StepStatus = {
    step: FormStep;
    filled: number;
    required: number;
    errorCount: number;
};

function JobField({
    id,
    label,
    required,
    hint,
    error,
    children,
}: {
    id: string;
    label: string;
    required?: boolean;
    hint?: string;
    error?: string;
    children: ReactNode;
}) {
    return (
        <div className="flex min-w-0 flex-col gap-1.5">
            <Label htmlFor={id} className={labelClass}>
                {label}
                {required && <span className="text-destructive"> *</span>}
            </Label>
            {children}
            {hint && !error && <p className={hintClass}>{hint}</p>}
            <InputError
                id={`${id}-error`}
                message={error}
                role="alert"
                className="mt-0"
                data-testid={`error-${id}`}
            />
        </div>
    );
}

/** A titled cluster of related fields inside a form step. */
function FieldGroup({
    title,
    description,
    children,
}: {
    title: string;
    description?: string;
    children: ReactNode;
}) {
    return (
        <div className="flex flex-col gap-4 border-t border-[var(--line)] pt-6 first:border-t-0 first:pt-0">
            <div className="flex flex-col gap-0.5">
                <h3 className="font-mono text-[11px] font-bold tracking-[0.1em] text-[#3E5466] uppercase">
                    {title}
                </h3>
                {description && <p className={hintClass}>{description}</p>}
            </div>
            {children}
        </div>
    );
}

function JobFormSection({
    step,
    status,
    hidden,
    children,
}: {
    step: FormStep;
    status: StepStatus;
    hidden?: boolean;
    children: ReactNode;
}) {
    const Icon = step.icon;

    return (
        <section
            id={step.id}
            aria-labelledby={`${step.id}-title`}
            hidden={hidden}
            className="min-w-0 scroll-mt-20 rounded-xl border border-[#DBE3E5] bg-white shadow-[0_1px_2px_rgba(16,42,67,.04)]"
            data-testid={`section-${step.step}`}
        >
            <header className="flex items-start gap-3.5 border-b border-[#DBE3E5] px-6 py-5">
                <span
                    className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-[#E6F4F2] text-[#1F6F66]"
                    aria-hidden="true"
                >
                    <Icon className="size-5" strokeWidth={1.8} />
                </span>
                <div className="flex min-w-0 flex-1 flex-col">
                    <p className="font-mono text-[11px] font-bold tracking-[0.12em] text-[#3E5466] uppercase">
                        Step {step.step} of {FORM_STEPS.length}
                    </p>
                    <h2
                        id={`${step.id}-title`}
                        className="mt-0.5 flex flex-wrap items-center gap-2 font-serif text-xl leading-tight font-bold text-[#102A43]"
                    >
                        {step.title}
                        {step.optional && (
                            <span className="rounded-full border border-[var(--line)] bg-[var(--surface-soft)] px-2 py-0.5 font-sans text-[10px] font-semibold tracking-wide text-[var(--slate)] uppercase">
                                Optional
                            </span>
                        )}
                    </h2>
                    <p className="mt-0.5 text-[13px] text-[#5D7180]">
                        {step.description}
                    </p>
                </div>
                <StepBadge status={status} className="hidden sm:flex" />
            </header>
            <div className="flex flex-col gap-7 p-6">{children}</div>
        </section>
    );
}

function StepBadge({
    status,
    className,
}: {
    status: StepStatus;
    className?: string;
}) {
    if (status.errorCount > 0) {
        return (
            <span
                className={cn(
                    'shrink-0 items-center gap-1 rounded-full bg-[var(--danger-soft)] px-2.5 py-1 text-xs font-medium text-[var(--danger)]',
                    className,
                )}
            >
                <CircleAlert className="size-3.5" aria-hidden="true" />
                {status.errorCount} to fix
            </span>
        );
    }
    if (status.required === 0) {
        return null;
    }

    const complete = status.filled === status.required;

    return (
        <span
            className={cn(
                'shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium',
                complete
                    ? 'bg-[var(--teal-light)] text-[var(--teal-ink)]'
                    : 'bg-[var(--surface-soft)] text-[var(--slate)]',
                className,
            )}
        >
            {complete && <Check className="size-3.5" aria-hidden="true" />}
            {status.filled}/{status.required} required
        </span>
    );
}

export type JobPostWizardProps = JobPostFormProps & {
    /** Superadmin console: its own copy and agency picker, and its own save route. */
    console?: {
        title: string;
        subtitle: string;
        backHref: string;
        backLabel: string;
        beforeSteps: ReactNode;
        /** Where to send the form, with extra fields; `null` stops the save (the page shows why). */
        onPublish: (values: JobForm) => {
            url: string;
            method: 'post' | 'put';
            data?: Record<string, unknown>;
        } | null;
        /** Server errors on fields outside the four steps, such as `agency_id`. */
        onServerErrors?: (errors: Record<string, string>) => void;
    };
};

/** The four-step job post form used by Post a job, Edit job and the superadmin's Add job post. */
export function JobPostWizard(props: JobPostWizardProps) {
    const { agency, categories, options, today, jobPost } = props;
    const title =
        props.console?.title ??
        (jobPost ? 'Update job post' : 'Post a new job');
    const [publishing, setPublishing] = useState(false);
    const publishingRef = useRef(false);
    const schema = useMemo(
        () => createJobFormSchema(options, today, categories),
        [options, today, categories],
    );
    const {
        control,
        register,
        setError,
        watch,
        setValue,
        clearErrors,
        handleSubmit,
        trigger,
        formState: { errors: formErrors, isSubmitted },
    } = useForm<JobForm>({
        defaultValues: jobPost
            ? fromJobPostPayload(jobPost, categories)
            : emptyJobForm,
        resolver: zodResolver(schema),
        shouldFocusError: false,
    });
    const form = watch();
    const errors: Partial<Record<keyof JobForm, string>> = Object.fromEntries(
        Object.entries(formErrors).map(([field, error]) => [
            field,
            error?.message,
        ]),
    );
    const [reviewOpen, setReviewOpen] = useState(false);
    const [step, setStep] = useState(0);
    const focusAfterReviewClose = useRef(false);
    const formRef = useRef<HTMLFormElement>(null);
    const categoryOptions = categories;
    const selectedCategory = categories.find(
        (category) => category.id === form.categoryId,
    );
    const subCategoryOptions = selectedCategory?.subcategories ?? [];
    useEffect(() => {
        if (
            form.categoryId !== null &&
            !categories.some((category) => category.id === form.categoryId)
        ) {
            setValue('categoryId', null);
            setValue('subcategoryId', null);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [categories]);
    // A new agency on Add means another employer list; an edit keeps its (possibly archived) employer.
    useEffect(() => {
        if (
            !jobPost &&
            form.employerId !== null &&
            !props.employers.some((employer) => employer.id === form.employerId)
        ) {
            setValue('employerId', null);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [props.employers]);
    const selectedSubcategory = subCategoryOptions.find(
        (subCategory) => subCategory.id === form.subcategoryId,
    );
    const duplicates = useJobPostDuplicates(
        form.employerId,
        form.title,
        form.subcategoryId,
        jobPost?.id,
        props.console ? agency.id : undefined,
    );
    const previewJob = buildJobPostPreview(form, {
        agency,
        categories,
        employers: props.employers,
    });

    const requiredFilled: Partial<Record<keyof JobForm, boolean>> = {
        ...(form.postingType === 'joborder'
            ? { jobOrderNumber: form.jobOrderNumber.trim() !== '' }
            : {}),
        title: form.title.trim() !== '',
        categoryId: form.categoryId !== null,
        subcategoryId: form.subcategoryId !== null,
        location: form.location.trim() !== '',
        quantity: Number(form.quantity) > 0,
        contractDuration: Boolean(form.contractDuration),
        description: form.description.trim() !== '',
        education: Boolean(form.education),
    };
    const stepStatuses: StepStatus[] = FORM_STEPS.map((step) => {
        const required = step.fields.filter((field) => field in requiredFilled);

        return {
            step,
            required: required.length,
            filled: required.filter((field) => requiredFilled[field]).length,
            errorCount: step.fields.filter((field) => formErrors[field]).length,
        };
    });
    const totalErrors = stepStatuses.reduce(
        (sum, status) => sum + status.errorCount,
        0,
    );
    const salarySummary =
        form.salaryMin.trim() || form.salaryMax.trim()
            ? `${form.salaryCurrency} ${[form.salaryMin, form.salaryMax]
                  .map((value) => value.trim())
                  .filter(Boolean)
                  .join(' – ')}`
            : 'Not set';

    const checklist = (
        index: number,
    ): { label: string; done: boolean; optional?: boolean }[] =>
        [
            [
                ...(props.console
                    ? [{ label: 'Agency', done: agency.id !== 0 }]
                    : []),
                { label: 'Recruitment type', done: true },
                {
                    label: 'Job type',
                    done: Boolean(form.contractDuration),
                },
                ...(form.postingType === 'joborder'
                    ? [
                          {
                              label: 'Job order number',
                              done: Boolean(requiredFilled.jobOrderNumber),
                          },
                      ]
                    : []),
                { label: 'Job title', done: Boolean(requiredFilled.title) },
                {
                    label: 'Category and sub-category',
                    done: Boolean(requiredFilled.subcategoryId),
                },
                { label: 'Location', done: Boolean(requiredFilled.location) },
                {
                    label: 'Vacant positions',
                    done: Boolean(requiredFilled.quantity),
                },
                {
                    label: 'About this job',
                    done: Boolean(requiredFilled.description),
                },
            ],
            [
                {
                    label: 'Education level',
                    done: Boolean(requiredFilled.education),
                },
                {
                    label: 'Languages',
                    done: form.languages.length > 0,
                    optional: true,
                },
                {
                    label: 'Required documents',
                    done: form.requiredDocuments.length > 0,
                    optional: true,
                },
                {
                    label: 'Other requirements',
                    done: form.otherRequirements.trim() !== '',
                    optional: true,
                },
            ],
            form.questions.length
                ? form.questions.map((question, number) => ({
                      label: `Question ${number + 1}${question.label.trim() ? `: ${question.label.trim()}` : ''}`,
                      done: question.label.trim() !== '',
                  }))
                : [{ label: 'No questions yet', done: false, optional: true }],
            [
                {
                    label: 'Contact person',
                    done: form.contactName.trim() !== '',
                    optional: true,
                },
                {
                    label: 'Contact email',
                    done: form.contactEmail.trim() !== '',
                    optional: true,
                },
                {
                    label: 'Contact phone',
                    done: form.contactPhone.trim() !== '',
                    optional: true,
                },
            ],
        ][index];

    /**
     * Before the first submit, typing only clears a stale (often server)
     * error. Afterwards the field and the fields whose rules depend on it are
     * re-checked against the zod schema on every change, so an error stays
     * visible until the value is actually valid.
     */
    const setField = <K extends keyof JobForm>(field: K, value: JobForm[K]) => {
        setValue(field, value as PathValue<JobForm, K>, { shouldDirty: true });
        if (isSubmitted) {
            void trigger([field, ...(DEPENDENT_FIELDS[field] ?? [])]);
        } else {
            clearErrors(field);
        }
    };

    const changeCategory = (category: string) => {
        setField('categoryId', Number(category));
        setField('subcategoryId', null);
    };

    const focusFirstError = (
        fieldErrors: FieldErrors<JobForm> = formErrors,
        notify = true,
    ) => {
        const failing = FORM_STEPS.findIndex((formStep) =>
            formStep.fields.some((field) => fieldErrors[field]),
        );
        if (failing >= 0) setStep(failing);
        requestAnimationFrame(() => {
            const target = formRef.current?.querySelector<HTMLElement>(
                '[aria-invalid="true"]',
            );
            target?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            target?.focus({ preventScroll: true });
        });
        if (notify) toast.error('Please fix the highlighted fields.');
    };

    const publish = () =>
        handleSubmit(
            (values) => {
                if (publishingRef.current) return;
                const target = props.console
                    ? props.console.onPublish(values)
                    : {
                          url: jobPost
                              ? updateJobPost(jobPost.id).url
                              : storeJobPost().url,
                          method: jobPost
                              ? ('put' as const)
                              : ('post' as const),
                      };
                if (target === null) {
                    setReviewOpen(false);
                    return;
                }
                publishingRef.current = true;
                router[target.method](
                    target.url,
                    { ...toJobPostPayload(values), ...target.data },
                    {
                        preserveScroll: true,
                        preserveState: 'errors',
                        onStart: () => setPublishing(true),
                        onError: (serverErrors) => {
                            props.console?.onServerErrors?.(serverErrors);
                            let hasFieldErrors = false;
                            for (const [key, message] of Object.entries(
                                serverErrors,
                            )) {
                                const field = serverErrorField(key);
                                if (field) {
                                    setError(field, {
                                        type: 'server',
                                        message,
                                    });
                                    hasFieldErrors = true;
                                }
                            }
                            focusAfterReviewClose.current = hasFieldErrors;
                            setReviewOpen(false);
                        },
                        onHttpException: (response) => {
                            if (!flashServerToast(response.data))
                                toast.error(
                                    'Could not reach the server. Check your connection and try again.',
                                );
                            setReviewOpen(false);
                            return false;
                        },
                        onNetworkError: () => {
                            toast.error(
                                'Could not reach the server. Check your connection and try again.',
                            );
                            return false;
                        },
                        onFinish: () => {
                            publishingRef.current = false;
                            setPublishing(false);
                        },
                    },
                );
            },
            () => {
                focusAfterReviewClose.current = true;
                setReviewOpen(false);
                toast.error('Please fix the highlighted fields.');
            },
        )();

    const goToStep = (next: number) => {
        setStep(next);
        requestAnimationFrame(() =>
            window.scrollTo({ top: 0, behavior: 'smooth' }),
        );
    };

    /** Checks the current step before moving on, so errors surface where they were made. */
    const continueToNext = async () => {
        const valid = await trigger(FORM_STEPS[step].fields);
        if (valid) {
            goToStep(step + 1);
        } else {
            focusFirstError();
        }
    };

    const invalid = (field: keyof JobForm, id: string) => ({
        'data-field': field,
        'aria-invalid': Boolean(errors[field]),
        'aria-describedby': errors[field] ? `${id}-error` : undefined,
    });

    const formatSalaryOnBlur = (field: 'salaryMin' | 'salaryMax') => {
        if (/^\d+(?:,\d{3})*$/.test(form[field])) {
            setField(
                field,
                Number(form[field].replaceAll(',', '')).toLocaleString('en-US'),
            );
        }
    };

    return (
        <>
            <Head title={title} />
            <DashboardPage className="gap-5 pt-5 pb-0">
                <PageHeader
                    className="items-end"
                    eyebrow={
                        <Link
                            href={props.console?.backHref ?? jobs()}
                            data-testid="button-back-to-jobs"
                            className="inline-flex min-h-8 items-center gap-1.5 self-start text-sm font-medium text-[#183B56]! hover:text-[#1F6F66]!"
                        >
                            <ChevronLeft
                                className="size-4"
                                strokeWidth={2}
                                aria-hidden="true"
                            />
                            {props.console?.backLabel ?? 'Back to jobs'}
                        </Link>
                    }
                    title={title}
                    subtitle={
                        props.console?.subtitle ??
                        (jobPost
                            ? 'Four short steps. Changes go live once you save.'
                            : 'Four short steps. You can review everything before it is published.')
                    }
                    actions={
                        props.console ? undefined : (
                            <div className="flex items-center gap-2.5 rounded-full border border-[#DBE3E5] bg-white py-2 pr-3.5 pl-2">
                                <span
                                    aria-hidden="true"
                                    className="flex size-8 items-center justify-center rounded-full bg-[#183B56] font-serif text-xs font-extrabold text-[#F3B344]"
                                >
                                    {agency.name
                                        .split(/\s+/)
                                        .slice(0, 2)
                                        .map((word) => word[0])
                                        .join('')
                                        .toUpperCase()}
                                </span>
                                <span className="flex flex-col leading-[1.2]">
                                    <span className="text-[11px] text-[#5D7180]">
                                        {jobPost
                                            ? `Job post #${jobPost.id}`
                                            : 'Posting as'}
                                    </span>
                                    <b className="text-sm text-[#102A43]">
                                        {agency.name}
                                    </b>
                                </span>
                            </div>
                        )
                    }
                />

                {props.console?.beforeSteps}

                <StepBar
                    steps={FORM_STEPS.map((formStep) => formStep.title)}
                    current={step}
                    onSelect={goToStep}
                />

                <div className="flex flex-wrap items-start gap-5">
                    <div className="flex min-w-0 flex-[2_1_560px] flex-col gap-5">
                        <form
                            ref={formRef}
                            id="form-new-job"
                            noValidate
                            onSubmit={handleSubmit(
                                () => setReviewOpen(true),
                                (fieldErrors) => focusFirstError(fieldErrors),
                            )}
                            className="flex w-full flex-col gap-5"
                            data-testid="form-new-job"
                        >
                            <fieldset
                                disabled={publishing}
                                className="contents"
                            >
                                <JobFormSection
                                    step={FORM_STEPS[0]}
                                    status={stepStatuses[0]}
                                    hidden={step !== 0}
                                >
                                    <FieldGroup
                                        title="Role"
                                        description="How this vacancy is recruited and what it is called."
                                    >
                                        <div className="flex flex-col gap-1.5">
                                            <span
                                                id="posting-type-label"
                                                className={labelClass}
                                            >
                                                Recruitment type
                                            </span>
                                            <SegmentedControl
                                                value={form.postingType}
                                                onValueChange={(value) =>
                                                    setField(
                                                        'postingType',
                                                        value,
                                                    )
                                                }
                                                options={options.recruitment_types.map(
                                                    (value) => ({
                                                        value,
                                                        label:
                                                            value === 'joborder'
                                                                ? 'Job order'
                                                                : 'Manpooling',
                                                    }),
                                                )}
                                                aria-labelledby="posting-type-label"
                                                data-testid="toggle-posting-type"
                                            />
                                            <p className={hintClass}>
                                                {form.postingType === 'joborder'
                                                    ? 'A specific, approved job order from a foreign employer.'
                                                    : 'Build a pool of qualified candidates for future job orders.'}
                                            </p>
                                        </div>
                                        <div className="grid gap-4 sm:grid-cols-2">
                                            {form.postingType ===
                                                'joborder' && (
                                                <JobField
                                                    id="job-order-number"
                                                    label="Job order number"
                                                    required
                                                    error={
                                                        errors.jobOrderNumber
                                                    }
                                                >
                                                    <Input
                                                        id="job-order-number"
                                                        required
                                                        value={
                                                            form.jobOrderNumber
                                                        }
                                                        onChange={(event) =>
                                                            setField(
                                                                'jobOrderNumber',
                                                                event.target
                                                                    .value,
                                                            )
                                                        }
                                                        placeholder="e.g. JO-2026-0184"
                                                        {...invalid(
                                                            'jobOrderNumber',
                                                            'job-order-number',
                                                        )}
                                                        className={inputClass}
                                                        data-testid="input-job-order-number"
                                                    />
                                                </JobField>
                                            )}
                                            <JobField
                                                id="job-employer-select"
                                                label="Employer (optional)"
                                                hint="The foreign employer behind this vacancy."
                                            >
                                                <Select
                                                    value={
                                                        form.employerId?.toString() ??
                                                        'none'
                                                    }
                                                    onValueChange={(value) =>
                                                        setField(
                                                            'employerId',
                                                            value === 'none'
                                                                ? null
                                                                : Number(value),
                                                        )
                                                    }
                                                >
                                                    <SelectTrigger
                                                        id="job-employer-select"
                                                        className={selectClass}
                                                        data-testid="select-job-employer"
                                                    >
                                                        <SelectValue placeholder="Choose an employer" />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        <SelectItem value="none">
                                                            No employer
                                                        </SelectItem>
                                                        {props.employers.map(
                                                            (employer) => (
                                                                <SelectItem
                                                                    key={
                                                                        employer.id
                                                                    }
                                                                    value={String(
                                                                        employer.id,
                                                                    )}
                                                                >
                                                                    {
                                                                        employer.name
                                                                    }
                                                                </SelectItem>
                                                            ),
                                                        )}
                                                    </SelectContent>
                                                </Select>
                                            </JobField>
                                        </div>
                                        {jobPost &&
                                            form.employerId !== null &&
                                            !props.employers.some(
                                                (employer) =>
                                                    employer.id ===
                                                    form.employerId,
                                            ) && (
                                                <JobField
                                                    id="job-employer"
                                                    label="Employer"
                                                    error={errors.employerId}
                                                >
                                                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--amber)]/50 bg-[var(--amber)]/10 px-3 py-2.5">
                                                        <p className="text-sm text-[var(--navy)]">
                                                            The saved employer
                                                            is no longer
                                                            available. Clear it
                                                            before saving.
                                                        </p>
                                                        <Button
                                                            id="job-employer"
                                                            type="button"
                                                            variant="secondary"
                                                            size="sm"
                                                            onClick={() =>
                                                                setField(
                                                                    'employerId',
                                                                    null,
                                                                )
                                                            }
                                                            {...invalid(
                                                                'employerId',
                                                                'job-employer',
                                                            )}
                                                        >
                                                            Clear employer
                                                        </Button>
                                                    </div>
                                                </JobField>
                                            )}
                                        <div className="grid gap-4 sm:grid-cols-2">
                                            <JobField
                                                id="job-title"
                                                label="Job title"
                                                required
                                                error={errors.title}
                                            >
                                                <Input
                                                    id="job-title"
                                                    required
                                                    value={form.title}
                                                    onChange={(event) =>
                                                        setField(
                                                            'title',
                                                            event.target.value,
                                                        )
                                                    }
                                                    placeholder="e.g. Structural Welder"
                                                    {...invalid(
                                                        'title',
                                                        'job-title',
                                                    )}
                                                    className={inputClass}
                                                    data-testid="input-job-title"
                                                />
                                            </JobField>
                                            <JobField
                                                id="job-category"
                                                label="Category"
                                                required
                                                error={errors.categoryId}
                                            >
                                                <Select
                                                    value={
                                                        form.categoryId?.toString() ??
                                                        ''
                                                    }
                                                    onValueChange={
                                                        changeCategory
                                                    }
                                                >
                                                    <SelectTrigger
                                                        id="job-category"
                                                        aria-required
                                                        {...invalid(
                                                            'categoryId',
                                                            'job-category',
                                                        )}
                                                        className={selectClass}
                                                        data-testid="select-job-category-new"
                                                    >
                                                        <SelectValue placeholder="Choose a category" />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        {categoryOptions.map(
                                                            (category) => (
                                                                <SelectItem
                                                                    key={
                                                                        category.id
                                                                    }
                                                                    value={String(
                                                                        category.id,
                                                                    )}
                                                                    data-testid={`category-option-${category.name}`}
                                                                >
                                                                    {
                                                                        category.name
                                                                    }
                                                                </SelectItem>
                                                            ),
                                                        )}
                                                    </SelectContent>
                                                </Select>
                                            </JobField>
                                            <JobField
                                                id="job-subcategory"
                                                label="Sub-category"
                                                required
                                                error={errors.subcategoryId}
                                            >
                                                <Select
                                                    value={
                                                        form.subcategoryId?.toString() ??
                                                        ''
                                                    }
                                                    onValueChange={(value) =>
                                                        setField(
                                                            'subcategoryId',
                                                            Number(value),
                                                        )
                                                    }
                                                    disabled={
                                                        !form.categoryId ||
                                                        subCategoryOptions.length ===
                                                            0
                                                    }
                                                >
                                                    <SelectTrigger
                                                        id="job-subcategory"
                                                        aria-required
                                                        {...invalid(
                                                            'subcategoryId',
                                                            'job-subcategory',
                                                        )}
                                                        className={selectClass}
                                                        data-testid="select-job-subcategory-new"
                                                    >
                                                        <SelectValue
                                                            placeholder={
                                                                form.categoryId
                                                                    ? 'Choose a sub-category'
                                                                    : 'Choose a category first'
                                                            }
                                                        />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        {subCategoryOptions.map(
                                                            (subCategory) => (
                                                                <SelectItem
                                                                    key={
                                                                        subCategory.id
                                                                    }
                                                                    value={String(
                                                                        subCategory.id,
                                                                    )}
                                                                    data-testid={`subcategory-option-${subCategory.name}`}
                                                                >
                                                                    {
                                                                        subCategory.name
                                                                    }
                                                                </SelectItem>
                                                            ),
                                                        )}
                                                    </SelectContent>
                                                </Select>
                                            </JobField>
                                        </div>
                                    </FieldGroup>

                                    <FieldGroup
                                        title="Placement"
                                        description="Where the work is and how many people you are hiring."
                                    >
                                        <JobField
                                            id="job-location"
                                            label="Location"
                                            required
                                            error={errors.location}
                                        >
                                            <JobLocationCombobox
                                                id="job-location"
                                                required
                                                value={form.location}
                                                onChange={(value) =>
                                                    setField('location', value)
                                                }
                                                {...invalid(
                                                    'location',
                                                    'job-location',
                                                )}
                                                className={inputClass}
                                                data-testid="input-job-location"
                                            />
                                        </JobField>
                                        <div className="grid gap-4 sm:grid-cols-2">
                                            <JobField
                                                id="job-quantity"
                                                label="Vacant positions"
                                                required
                                                error={errors.quantity}
                                            >
                                                <NumberStepper
                                                    id="job-quantity"
                                                    required
                                                    value={form.quantity}
                                                    onChange={(value) =>
                                                        setField(
                                                            'quantity',
                                                            value,
                                                        )
                                                    }
                                                    {...invalid(
                                                        'quantity',
                                                        'job-quantity',
                                                    )}
                                                    max={65535}
                                                    data-testid="input-job-quantity"
                                                />
                                            </JobField>
                                            <JobField
                                                id="job-contract"
                                                label="Job type / Duration"
                                                required
                                                error={errors.contractDuration}
                                            >
                                                <Select
                                                    value={
                                                        form.contractDuration
                                                    }
                                                    onValueChange={(value) =>
                                                        setField(
                                                            'contractDuration',
                                                            value as ContractDuration,
                                                        )
                                                    }
                                                >
                                                    <SelectTrigger
                                                        id="job-contract"
                                                        aria-required
                                                        {...invalid(
                                                            'contractDuration',
                                                            'job-contract',
                                                        )}
                                                        className={selectClass}
                                                        data-testid="select-job-contract"
                                                    >
                                                        <SelectValue />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        {options.contract_types.map(
                                                            (value) => (
                                                                <SelectItem
                                                                    key={value}
                                                                    value={
                                                                        value
                                                                    }
                                                                    data-testid={`contract-option-${value}`}
                                                                >
                                                                    {
                                                                        CONTRACT_LABELS[
                                                                            value
                                                                        ]
                                                                    }
                                                                </SelectItem>
                                                            ),
                                                        )}
                                                    </SelectContent>
                                                </Select>
                                            </JobField>
                                        </div>
                                    </FieldGroup>

                                    <FieldGroup
                                        title="Pay & timeline"
                                        description="Leave the salary blank to show it as competitive."
                                    >
                                        <div className="grid gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
                                            <div className="flex min-w-0 flex-col gap-1.5">
                                                <Label
                                                    htmlFor="job-salary-min"
                                                    className={labelClass}
                                                >
                                                    Monthly salary range
                                                </Label>
                                                <div className="flex min-w-0 items-center gap-2">
                                                    <Select
                                                        value={
                                                            form.salaryCurrency
                                                        }
                                                        onValueChange={(
                                                            value,
                                                        ) =>
                                                            setField(
                                                                'salaryCurrency',
                                                                value as JobForm['salaryCurrency'],
                                                            )
                                                        }
                                                    >
                                                        <SelectTrigger
                                                            className={cn(
                                                                selectClass,
                                                                'w-24 shrink-0',
                                                            )}
                                                            aria-label="Salary currency"
                                                            {...invalid(
                                                                'salaryCurrency',
                                                                'job-salary-currency',
                                                            )}
                                                            data-testid="select-salary-currency"
                                                        >
                                                            <SelectValue />
                                                        </SelectTrigger>
                                                        <SelectContent>
                                                            {options.currencies.map(
                                                                (currency) => (
                                                                    <SelectItem
                                                                        key={
                                                                            currency
                                                                        }
                                                                        value={
                                                                            currency
                                                                        }
                                                                        data-testid={`currency-option-${currency}`}
                                                                    >
                                                                        {
                                                                            currency
                                                                        }
                                                                    </SelectItem>
                                                                ),
                                                            )}
                                                        </SelectContent>
                                                    </Select>
                                                    <Input
                                                        id="job-salary-min"
                                                        value={form.salaryMin}
                                                        onChange={(event) =>
                                                            setField(
                                                                'salaryMin',
                                                                event.target
                                                                    .value,
                                                            )
                                                        }
                                                        onBlur={() =>
                                                            formatSalaryOnBlur(
                                                                'salaryMin',
                                                            )
                                                        }
                                                        inputMode="numeric"
                                                        placeholder="Min"
                                                        aria-label="Minimum salary"
                                                        {...invalid(
                                                            'salaryMin',
                                                            'job-salary-min',
                                                        )}
                                                        className={cn(
                                                            inputClass,
                                                            'flex-1',
                                                        )}
                                                        data-testid="input-job-salary-min"
                                                    />
                                                    <span
                                                        className="text-xs text-[var(--slate)]"
                                                        aria-hidden="true"
                                                    >
                                                        –
                                                    </span>
                                                    <Input
                                                        id="job-salary-max"
                                                        value={form.salaryMax}
                                                        onChange={(event) =>
                                                            setField(
                                                                'salaryMax',
                                                                event.target
                                                                    .value,
                                                            )
                                                        }
                                                        onBlur={() =>
                                                            formatSalaryOnBlur(
                                                                'salaryMax',
                                                            )
                                                        }
                                                        inputMode="numeric"
                                                        placeholder="Max"
                                                        aria-label="Maximum salary"
                                                        {...invalid(
                                                            'salaryMax',
                                                            'job-salary-max',
                                                        )}
                                                        className={cn(
                                                            inputClass,
                                                            'flex-1',
                                                        )}
                                                        data-testid="input-job-salary-max"
                                                    />
                                                </div>
                                                <InputError
                                                    id="job-salary-currency-error"
                                                    message={
                                                        errors.salaryCurrency
                                                    }
                                                    role="alert"
                                                    className="mt-0"
                                                />
                                                <InputError
                                                    id="job-salary-min-error"
                                                    message={errors.salaryMin}
                                                    role="alert"
                                                    className="mt-0"
                                                />
                                                <InputError
                                                    id="job-salary-max-error"
                                                    message={errors.salaryMax}
                                                    role="alert"
                                                    className="mt-0"
                                                />
                                            </div>
                                            <JobField
                                                id="job-closing-date"
                                                label="Closing date"
                                                hint="Leave blank to keep the post open until you close it."
                                                error={errors.closingDate}
                                            >
                                                <Input
                                                    id="job-closing-date"
                                                    type="date"
                                                    min={today}
                                                    {...invalid(
                                                        'closingDate',
                                                        'job-closing-date',
                                                    )}
                                                    value={form.closingDate}
                                                    onChange={(event) =>
                                                        setField(
                                                            'closingDate',
                                                            event.target.value,
                                                        )
                                                    }
                                                    className={inputClass}
                                                    data-testid="input-job-closing-date"
                                                />
                                            </JobField>
                                        </div>
                                    </FieldGroup>

                                    <FieldGroup
                                        title="Description"
                                        description="This is the main text applicants read on the job page."
                                    >
                                        <JobField
                                            id="job-description"
                                            label="About this job"
                                            required
                                            error={errors.description}
                                        >
                                            <RichTextEditor
                                                id="job-description"
                                                value={form.description}
                                                onChange={(value) =>
                                                    setField(
                                                        'description',
                                                        value,
                                                    )
                                                }
                                                rows={8}
                                                placeholder="Describe the role, key responsibilities and what the successful applicant can expect."
                                                {...invalid(
                                                    'description',
                                                    'job-description',
                                                )}
                                                data-testid="input-job-description"
                                            />
                                        </JobField>
                                        <label
                                            htmlFor="job-urgent"
                                            className={cn(
                                                'flex w-full cursor-pointer items-start gap-3 rounded-lg border px-4 py-3 transition-colors',
                                                form.urgent
                                                    ? 'border-[var(--amber)] bg-[var(--amber)]/15'
                                                    : 'border-[var(--line)] hover:border-[var(--amber)]/60 hover:bg-[var(--amber)]/5',
                                            )}
                                        >
                                            <Checkbox
                                                id="job-urgent"
                                                checked={form.urgent}
                                                onCheckedChange={(checked) =>
                                                    setField(
                                                        'urgent',
                                                        checked === true,
                                                    )
                                                }
                                                className="mt-0.5 rounded border-[var(--amber)] focus-visible:ring-2 focus-visible:ring-[var(--teal)]/40 data-[state=checked]:border-[var(--amber)] data-[state=checked]:bg-[var(--amber)] data-[state=checked]:text-white"
                                                data-testid="checkbox-job-urgent"
                                            />
                                            <span className="flex-1">
                                                <span className="flex items-center gap-1.5 text-[13px] font-semibold text-[var(--navy)]">
                                                    <Flame
                                                        className="size-3.5 text-[var(--amber-hover)]"
                                                        aria-hidden="true"
                                                    />
                                                    Mark as urgent
                                                </span>
                                                <span className="mt-0.5 block text-[11px] text-[var(--slate)]">
                                                    Adds an Urgent badge to the
                                                    job post to highlight
                                                    priority recruitment.
                                                </span>
                                            </span>
                                        </label>
                                    </FieldGroup>
                                </JobFormSection>

                                <JobFormSection
                                    step={FORM_STEPS[1]}
                                    status={stepStatuses[1]}
                                    hidden={step !== 1}
                                >
                                    <FieldGroup
                                        title="Qualifications"
                                        description="The baseline every applicant should meet."
                                    >
                                        <div className="grid gap-4 sm:grid-cols-2">
                                            <JobField
                                                id="job-education"
                                                label="Education level"
                                                required
                                                error={errors.education}
                                            >
                                                <Select
                                                    value={form.education}
                                                    onValueChange={(value) =>
                                                        setField(
                                                            'education',
                                                            value as JobForm['education'],
                                                        )
                                                    }
                                                >
                                                    <SelectTrigger
                                                        id="job-education"
                                                        aria-required
                                                        {...invalid(
                                                            'education',
                                                            'job-education',
                                                        )}
                                                        className={selectClass}
                                                        data-testid="select-job-education"
                                                    >
                                                        <SelectValue placeholder="Choose an education level" />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        {options.education_levels.map(
                                                            (level) => (
                                                                <SelectItem
                                                                    key={level}
                                                                    value={
                                                                        level
                                                                    }
                                                                    data-testid={`education-option-${level}`}
                                                                >
                                                                    {
                                                                        EDUCATION_LABELS[
                                                                            level
                                                                        ]
                                                                    }
                                                                </SelectItem>
                                                            ),
                                                        )}
                                                    </SelectContent>
                                                </Select>
                                            </JobField>
                                            <div className="flex min-w-0 flex-col gap-1.5">
                                                <Label
                                                    htmlFor="job-min-experience"
                                                    className={labelClass}
                                                >
                                                    Experience (years)
                                                </Label>
                                                <div className="flex items-center gap-2">
                                                    <Input
                                                        id="job-min-experience"
                                                        type="number"
                                                        min={0}
                                                        step={1}
                                                        inputMode="numeric"
                                                        value={
                                                            form.minExperienceYears
                                                        }
                                                        onChange={(event) =>
                                                            setField(
                                                                'minExperienceYears',
                                                                event.target
                                                                    .value,
                                                            )
                                                        }
                                                        placeholder="Min"
                                                        aria-label="Minimum experience in years"
                                                        {...invalid(
                                                            'minExperienceYears',
                                                            'job-min-experience',
                                                        )}
                                                        className={cn(
                                                            inputClass,
                                                            'flex-1',
                                                        )}
                                                        data-testid="input-job-min-experience"
                                                    />
                                                    <span className="text-xs text-[var(--slate)]">
                                                        to
                                                    </span>
                                                    <Input
                                                        id="job-max-experience"
                                                        type="number"
                                                        min={0}
                                                        step={1}
                                                        inputMode="numeric"
                                                        value={
                                                            form.maxExperienceYears
                                                        }
                                                        onChange={(event) =>
                                                            setField(
                                                                'maxExperienceYears',
                                                                event.target
                                                                    .value,
                                                            )
                                                        }
                                                        placeholder="Max"
                                                        aria-label="Maximum experience in years"
                                                        {...invalid(
                                                            'maxExperienceYears',
                                                            'job-max-experience',
                                                        )}
                                                        className={cn(
                                                            inputClass,
                                                            'flex-1',
                                                        )}
                                                        data-testid="input-job-max-experience"
                                                    />
                                                </div>
                                                <InputError
                                                    id="job-min-experience-error"
                                                    message={
                                                        errors.minExperienceYears
                                                    }
                                                    role="alert"
                                                    className="mt-0"
                                                />
                                                <InputError
                                                    id="job-max-experience-error"
                                                    message={
                                                        errors.maxExperienceYears
                                                    }
                                                    role="alert"
                                                    className="mt-0"
                                                />
                                            </div>
                                        </div>
                                        <div className="flex min-w-0 flex-col gap-1.5">
                                            <Label
                                                id="job-gender-label"
                                                className={labelClass}
                                            >
                                                Gender requirement
                                            </Label>
                                            <SegmentedControl
                                                value={form.gender}
                                                onValueChange={(value) =>
                                                    setField('gender', value)
                                                }
                                                options={options.genders.map(
                                                    (value) => ({
                                                        value: value as GenderRequirement,
                                                        label: GENDER_LABELS[
                                                            value
                                                        ],
                                                    }),
                                                )}
                                                aria-labelledby="job-gender-label"
                                                data-testid="toggle-job-gender"
                                            />
                                        </div>
                                    </FieldGroup>

                                    <FieldGroup
                                        title="Languages"
                                        description="Add each language applicants must speak and the level needed."
                                    >
                                        <div className="flex flex-col gap-1.5">
                                            <span className="sr-only">
                                                Required languages
                                            </span>
                                            <LanguageChipsField
                                                value={form.languages}
                                                onChange={(value) =>
                                                    setField('languages', value)
                                                }
                                                options={options.languages}
                                                proficiencies={
                                                    options.proficiencies
                                                }
                                            />
                                            <div
                                                data-field="languages"
                                                tabIndex={-1}
                                                aria-invalid={Boolean(
                                                    formErrors.languages,
                                                )}
                                            >
                                                <InputError
                                                    role="alert"
                                                    message={errors.languages}
                                                />
                                                {formErrors.languages?.map?.(
                                                    (entry, index) => (
                                                        <InputError
                                                            key={index}
                                                            role="alert"
                                                            message={
                                                                entry?.language
                                                                    ?.message ??
                                                                entry
                                                                    ?.proficiency
                                                                    ?.message
                                                            }
                                                        />
                                                    ),
                                                )}
                                            </div>
                                        </div>
                                    </FieldGroup>

                                    <FieldGroup
                                        title="Required documents"
                                        description="Certificates, clearances and medical results applicants must submit. They appear on the job page as what to prepare."
                                    >
                                        <JobPostDocumentsField
                                            value={form.requiredDocuments}
                                            onChange={(documents) =>
                                                setField(
                                                    'requiredDocuments',
                                                    documents,
                                                )
                                            }
                                            error={errors.requiredDocuments}
                                        />
                                    </FieldGroup>

                                    <FieldGroup
                                        title="Additional details"
                                        description="Optional notes on extra criteria and how to apply."
                                    >
                                        <div className="flex flex-col gap-1.5">
                                            <Label
                                                htmlFor="job-other-requirements"
                                                className={labelClass}
                                            >
                                                Other requirements / Additional
                                                qualifications
                                            </Label>
                                            <p
                                                id="other-requirements-hint"
                                                className={hintClass}
                                            >
                                                Add any specific certifications,
                                                licenses, or special
                                                requirements not covered above.
                                            </p>
                                            <RichTextEditor
                                                id="job-other-requirements"
                                                value={form.otherRequirements}
                                                onChange={(value) =>
                                                    setField(
                                                        'otherRequirements',
                                                        value,
                                                    )
                                                }
                                                rows={5}
                                                {...invalid(
                                                    'otherRequirements',
                                                    'job-other-requirements',
                                                )}
                                                aria-describedby={
                                                    errors.otherRequirements
                                                        ? 'other-requirements-hint job-other-requirements-error'
                                                        : 'other-requirements-hint'
                                                }
                                                data-testid="input-job-other-requirements"
                                            />
                                            <InputError
                                                id="job-other-requirements-error"
                                                role="alert"
                                                message={
                                                    errors.otherRequirements
                                                }
                                            />
                                        </div>
                                        <JobField
                                            id="job-apply-instructions"
                                            label="How to apply / Submission instructions"
                                            hint="e.g. Bring original certificates to the interview."
                                            error={errors.applyInstructions}
                                        >
                                            <Input
                                                placeholder="e.g. Email your CV and passport copy to the contact below."
                                                id="job-apply-instructions"
                                                {...invalid(
                                                    'applyInstructions',
                                                    'job-apply-instructions',
                                                )}
                                                value={form.applyInstructions}
                                                onChange={(event) =>
                                                    setField(
                                                        'applyInstructions',
                                                        event.target.value,
                                                    )
                                                }
                                                className={inputClass}
                                                data-testid="input-job-apply-instructions"
                                            />
                                        </JobField>
                                    </FieldGroup>
                                </JobFormSection>

                                <JobFormSection
                                    step={FORM_STEPS[2]}
                                    status={stepStatuses[2]}
                                    hidden={step !== 2}
                                >
                                    <JobPostQuestionsField
                                        control={control}
                                        register={register}
                                        setValue={setValue}
                                        errors={formErrors}
                                        options={options.answer_types}
                                    />
                                </JobFormSection>

                                <JobFormSection
                                    step={FORM_STEPS[3]}
                                    status={stepStatuses[3]}
                                    hidden={step !== 3}
                                >
                                    <div className="grid gap-4 sm:grid-cols-2">
                                        <JobField
                                            id="job-contact-name"
                                            label="Contact person"
                                            error={errors.contactName}
                                        >
                                            <Input
                                                placeholder="e.g. Maria Santos"
                                                id="job-contact-name"
                                                {...invalid(
                                                    'contactName',
                                                    'job-contact-name',
                                                )}
                                                value={form.contactName}
                                                onChange={(event) =>
                                                    setField(
                                                        'contactName',
                                                        event.target.value,
                                                    )
                                                }
                                                className={inputClass}
                                                data-testid="input-job-contact-name"
                                            />
                                        </JobField>
                                        <JobField
                                            id="job-contact-email"
                                            label="Contact email"
                                            error={errors.contactEmail}
                                        >
                                            <Input
                                                placeholder="e.g. hiring@agency.com"
                                                id="job-contact-email"
                                                type="email"
                                                value={form.contactEmail}
                                                onChange={(event) =>
                                                    setField(
                                                        'contactEmail',
                                                        event.target.value,
                                                    )
                                                }
                                                {...invalid(
                                                    'contactEmail',
                                                    'job-contact-email',
                                                )}
                                                className={inputClass}
                                                data-testid="input-job-contact-email"
                                            />
                                        </JobField>
                                    </div>
                                    <JobField
                                        id="job-contact-phone"
                                        label="Contact phone"
                                        error={errors.contactPhone}
                                    >
                                        <PhoneField
                                            size="md"
                                            {...invalid(
                                                'contactPhone',
                                                'job-contact-phone',
                                            )}
                                            value={form.contactPhone}
                                            onChange={(value) =>
                                                setField('contactPhone', value)
                                            }
                                        />
                                    </JobField>
                                </JobFormSection>
                            </fieldset>
                        </form>
                    </div>

                    <aside
                        aria-label="Listing preview and checklist"
                        className="sticky top-4 flex min-w-0 flex-[1_1_300px] flex-col gap-4"
                    >
                        <section className="overflow-hidden rounded-xl border border-[#DBE3E5] bg-white">
                            <div className="flex items-center justify-between border-b border-[#EEF2F4] px-[18px] py-3.5">
                                <h2 className="text-xs font-bold tracking-[0.08em] text-[#5D7180] uppercase">
                                    Listing preview
                                </h2>
                                <span className="text-xs text-[#5D7180]">
                                    How applicants see it
                                </span>
                            </div>
                            <div className="flex flex-col gap-3.5 p-[18px]">
                                <div className="flex items-start gap-3">
                                    <span
                                        aria-hidden="true"
                                        className="flex size-12 shrink-0 items-center justify-center rounded-[10px] bg-[#183B56] text-[#F3B344]"
                                    >
                                        <BriefcaseBusiness
                                            className="size-[22px]"
                                            strokeWidth={1.8}
                                        />
                                    </span>
                                    <span className="min-w-0">
                                        <b
                                            className={cn(
                                                'block font-serif text-lg leading-[1.25] wrap-anywhere',
                                                form.title.trim()
                                                    ? 'text-[#102A43]'
                                                    : 'text-[#9AA8B3]',
                                            )}
                                        >
                                            {form.title.trim() || 'Job title'}
                                        </b>
                                        <span className="text-[13px] text-[#5D7180]">
                                            {agency.name}
                                        </span>
                                    </span>
                                </div>
                                <div className="flex flex-wrap gap-1.5">
                                    <span className="rounded-[5px] bg-[#E6F4F2] px-2 py-0.5 text-xs font-semibold text-[#1F6F66]">
                                        {form.postingType === 'joborder'
                                            ? 'Job order'
                                            : 'Manpooling'}
                                    </span>
                                    {CONTRACT_LABELS[form.contractDuration] && (
                                        <span className="rounded-[5px] bg-[#EEF1F3] px-2 py-0.5 text-xs font-semibold text-[#3E5466]">
                                            {
                                                CONTRACT_LABELS[
                                                    form.contractDuration
                                                ]
                                            }
                                        </span>
                                    )}
                                    <span className="rounded-[5px] bg-[#EEF1F3] px-2 py-0.5 text-xs font-semibold text-[#3E5466]">
                                        {form.quantity}{' '}
                                        {Number(form.quantity) === 1
                                            ? 'position'
                                            : 'positions'}
                                    </span>
                                    {form.urgent && (
                                        <span className="rounded-[5px] bg-[#FCEDEC] px-2 py-0.5 text-xs font-semibold text-[#C4373C]">
                                            Urgent
                                        </span>
                                    )}
                                </div>
                                <dl className="grid grid-cols-[86px_1fr] gap-x-2.5 gap-y-2 text-sm wrap-anywhere [&_dt]:text-[#5D7180]">
                                    {[
                                        ['Location', form.location.trim()],
                                        [
                                            'Salary',
                                            salarySummary === 'Not set'
                                                ? 'Competitive'
                                                : `${salarySummary} / month`,
                                        ],
                                        [
                                            'Closes',
                                            form.closingDate
                                                ? new Intl.DateTimeFormat(
                                                      'en-US',
                                                      {
                                                          month: 'short',
                                                          day: 'numeric',
                                                          year: 'numeric',
                                                      },
                                                  ).format(
                                                      new Date(
                                                          `${form.closingDate}T12:00:00`,
                                                      ),
                                                  )
                                                : 'Open until closed',
                                        ],
                                        [
                                            'Category',
                                            [
                                                selectedCategory?.name,
                                                selectedSubcategory?.name,
                                            ]
                                                .filter(Boolean)
                                                .join(' · '),
                                        ],
                                    ].map(([term, value]) => (
                                        <div key={term} className="contents">
                                            <dt>{term}</dt>
                                            <dd
                                                className={
                                                    value
                                                        ? 'text-[#3E5466]'
                                                        : 'text-[#9AA8B3] italic'
                                                }
                                            >
                                                {value || 'Not set'}
                                            </dd>
                                        </div>
                                    ))}
                                </dl>
                                <div className="flex flex-col gap-1.5">
                                    <span
                                        aria-hidden="true"
                                        className="h-2 w-full rounded bg-[#EEF2F4]"
                                    />
                                    <span
                                        aria-hidden="true"
                                        className="h-2 w-[86%] rounded bg-[#EEF2F4]"
                                    />
                                    <span
                                        aria-hidden="true"
                                        className="h-2 w-[64%] rounded bg-[#EEF2F4]"
                                    />
                                    <span className="text-xs text-[#5D7180]">
                                        The job description shows here.
                                    </span>
                                </div>
                            </div>
                        </section>

                        <section className="rounded-xl border border-[#DBE3E5] bg-white">
                            <div className="flex items-center justify-between border-b border-[#EEF2F4] px-[18px] py-3.5">
                                <h2 className="font-serif text-base font-bold text-[#102A43]">
                                    Step {step + 1} checklist
                                </h2>
                                <b className="text-[13px] text-[#3E5466]">
                                    {stepStatuses[step].required
                                        ? `${stepStatuses[step].filled} / ${stepStatuses[step].required}`
                                        : 'Optional'}
                                </b>
                            </div>
                            <ul className="px-[18px] pt-1.5 pb-3">
                                {checklist(step).map((item) => (
                                    <li
                                        key={item.label}
                                        className={cn(
                                            'flex min-h-[38px] items-center gap-2.5 border-b border-[#F1F4F5] text-sm last:border-b-0',
                                            item.done
                                                ? 'text-[#17334B]'
                                                : 'text-[#5D7180]',
                                        )}
                                    >
                                        <span
                                            aria-hidden="true"
                                            className={cn(
                                                'flex size-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-[#1F7A4D]',
                                                item.done
                                                    ? 'bg-[#E2F3EA]'
                                                    : 'border-2 border-[#C9D3D8]',
                                            )}
                                        >
                                            {item.done ? '✓' : ''}
                                        </span>
                                        <span className="flex-1">
                                            {item.label}
                                            <span className="sr-only">
                                                {item.done
                                                    ? ' (done)'
                                                    : ' (to do)'}
                                            </span>
                                        </span>
                                        {item.optional && (
                                            <span className="text-[11px] text-[#5D7180]">
                                                optional
                                            </span>
                                        )}
                                    </li>
                                ))}
                            </ul>
                        </section>

                        <section className="rounded-xl bg-[#FDF5E3] px-[18px] py-3.5 text-sm leading-[1.55] text-[#5C3A06]">
                            <b className="mb-1 block">{STEP_TIPS[step][0]}</b>
                            {STEP_TIPS[step][1]}
                        </section>
                    </aside>
                </div>

                <div
                    className="sticky bottom-0 z-10 -mx-[clamp(16px,2.4vw,32px)] flex flex-wrap items-center justify-between gap-3 border-t border-[#DBE3E5] bg-white px-[clamp(16px,2.4vw,32px)] py-3.5"
                    data-testid="job-action-bar"
                >
                    <div className="flex items-center gap-2">
                        <Link
                            href={props.console?.backHref ?? jobs()}
                            data-testid="button-cancel-job"
                            className="inline-flex h-12 items-center px-3.5 text-[15px] text-[#183B56]!"
                        >
                            Cancel
                        </Link>
                        {totalErrors > 0 && (
                            <p
                                className="flex items-center gap-1.5 text-[13px] font-medium text-[#C4373C]"
                                role="status"
                            >
                                <CircleAlert
                                    className="size-4"
                                    aria-hidden="true"
                                />
                                {totalErrors}{' '}
                                {totalErrors === 1
                                    ? 'field needs'
                                    : 'fields need'}{' '}
                                attention
                            </p>
                        )}
                    </div>
                    <div className="flex items-center gap-3">
                        <span className="text-[13px] text-[#5D7180]">
                            Step {step + 1} of {FORM_STEPS.length}
                        </span>
                        {step > 0 && (
                            <Button
                                variant="secondary"
                                size="lg"
                                type="button"
                                onClick={() => goToStep(step - 1)}
                            >
                                <ChevronLeft
                                    className="size-4"
                                    strokeWidth={2}
                                    aria-hidden="true"
                                />
                                Back
                            </Button>
                        )}
                        {step < FORM_STEPS.length - 1 ? (
                            <Button
                                variant="primary"
                                size="lg"
                                type="button"
                                onClick={() => void continueToNext()}
                                data-testid="button-continue-job"
                            >
                                Continue to {FORM_STEPS[step + 1].title}
                                <ChevronRight
                                    className="size-4"
                                    strokeWidth={2.2}
                                    aria-hidden="true"
                                />
                            </Button>
                        ) : (
                            <Button
                                variant="primary"
                                size="lg"
                                type="submit"
                                form="form-new-job"
                                data-testid="button-publish-job"
                                disabled={publishing}
                            >
                                {jobPost ? 'Review changes' : 'Review job post'}
                                <ChevronRight
                                    className="size-4"
                                    strokeWidth={2.2}
                                    aria-hidden="true"
                                />
                            </Button>
                        )}
                    </div>
                </div>
            </DashboardPage>
            <JobPostPreviewDialog
                open={reviewOpen}
                onOpenChange={(open) => {
                    if (!publishing) setReviewOpen(open);
                }}
                job={previewJob}
                duplicates={duplicates}
                onConfirm={publish}
                confirming={publishing}
                confirmLabel={jobPost ? 'Save changes' : undefined}
                onValidationClose={() => {
                    if (!focusAfterReviewClose.current) return false;
                    focusAfterReviewClose.current = false;
                    focusFirstError(undefined, false);
                    return true;
                }}
            />
        </>
    );
}
