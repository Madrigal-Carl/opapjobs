import { Head, router, setLayoutProps } from '@inertiajs/react';
import { Building2, BriefcaseBusiness } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { StatusPill } from '@/components/dashboard/badges';
import { DashboardEmptyState } from '@/components/dashboard/empty-state';
import { JobPostWizard } from '@/components/dashboard/job-post-wizard';
import { DashboardPage } from '@/components/dashboard/page';
import { PageHeader } from '@/components/dashboard/page-header';
import InputError from '@/components/input-error';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import {
    type EditableJobPost,
    type JobForm,
    type JobFormOptions,
    type JobPostCategory,
} from '@/data/job-form';
import {
    categorySubcategories,
    DISPLAY_STATUS_LABELS,
    jobPostDisplayStatus,
    todayIso,
    visibleAgencies,
} from '@/data/system/selectors';
import { commitSystemChange, useSystemState } from '@/data/system/store';
import type {
    AuditChange,
    JobPostQuestionRecord,
    JobPostRecord,
    OptionRecord,
} from '@/data/system/types';
import * as system from '@/routes/dashboard/system';
import {
    create as jobPostCreate,
    edit as jobPostEdit,
    show as jobPostShow,
} from '@/routes/dashboard/system/job-posts';
import type { Pathway } from '@/types/agency';

/**
 * Adding a job post from the Super Admin console (§4.5).
 *
 * The field set, labels and validation are the agency's post-a-job form
 * (`pages/dashboard/jobs/new.tsx` + `data/job-form.ts`) so a job post built
 * here obeys exactly the rules one built by an Agency obeys; the console-only
 * addition is the Agency picker in the first section, because in this console
 * nobody is signed in "as" an Agency.
 *
 * It is one stacked form rather than the stepped wizard used to add an
 * Agency: every section describes the same record and the zod schema
 * validates them together (`superRefine` covers job order ↔ recruitment type,
 * salary bounds and category → sub-category), so stepping would have to slice
 * a schema designed to run whole. The dependencies a wizard would reveal are
 * already progressive inside the form — the sub-category stays disabled until
 * a category is chosen, the pickers empty until an Agency is chosen.
 *
 * Saving writes to the in-memory console store only: no request leaves the
 * page, and the record starts `pending`, which `jobPostDisplayStatus` turns
 * into a display status from the closing date (§8.2).
 */

/** Option lists the console config screen owns, in their stored order. */
function activeValues(records: OptionRecord[]): string[] {
    return records
        .filter((record) => record.active)
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((record) => record.value);
}

/**
 * Keeps a configured list to the values this form's schema can parse. The
 * config screen may hold labels the schema was never typed against (the
 * seeded proficiency list, for one), so membership is checked rather than
 * asserted.
 */
function within<T extends string>(values: string[], allowed: T[]): T[] {
    const set = new Set<string>(allowed);
    return values.filter((value): value is T => set.has(value));
}

const CONTRACT_TYPES: JobFormOptions['contract_types'] = [
    'permanent',
    'fixed',
    'seasonal',
];
const EDUCATION_LEVELS: JobFormOptions['education_levels'] = [
    'secondary',
    'vocational',
    'bachelor',
    'master',
];
const GENDERS: JobFormOptions['genders'] = ['any', 'male', 'female'];
const RECRUITMENT_TYPES: JobFormOptions['recruitment_types'] = [
    'joborder',
    'manpooling',
];
const ANSWER_TYPES: JobFormOptions['answer_types'] = [
    'yesno',
    'short',
    'selection',
    'number',
];
const PROFICIENCY_LEVELS: JobFormOptions['proficiencies'] = [
    'basic',
    'conversational',
    'fluent',
];

function pathwayLabel(pathway: Pathway): string {
    return pathway === 'landbased' ? 'Landbased' : 'Seabased';
}

const nullable = (value: string): string | null => value.trim() || null;

const toNumber = (value: string): number | null =>
    value.trim() === '' ? null : Number(value.replaceAll(',', ''));

/** The saved job post in the shape the wizard fills itself in from. */
function toEditable(
    record: JobPostRecord,
    questions: JobPostQuestionRecord[],
): EditableJobPost {
    return {
        id: record.id,
        recruitment_type: record.recruitmentType,
        employer_id: null,
        job_title: record.jobTitle,
        job_subcategory_id: record.jobSubcategoryId,
        work_location: record.workLocation,
        vacant_positions: record.vacantPositions,
        contract_type: record.contractType,
        job_order_number: null,
        required_documents: [],
        salary_currency: record.salaryCurrency,
        monthly_salary_min: record.monthlySalaryMin,
        monthly_salary_max: record.monthlySalaryMax,
        education_level: record.educationLevel,
        min_experience_years: record.minExperienceYears,
        max_experience_years: record.maxExperienceYears,
        gender_requirement: record.genderRequirement,
        job_description: record.jobDescription,
        other_requirements: record.otherRequirements,
        application_instructions: record.applicationInstructions,
        contact_person_name: record.contactPersonName,
        contact_email: record.contactEmail,
        contact_phone: record.contactPhone,
        closing_date: record.closingDate,
        is_urgent: record.isUrgent,
        // The store keeps proficiency as free text; the form takes the three levels.
        languages: record.languages.flatMap(({ language, proficiency }) =>
            within([proficiency], PROFICIENCY_LEVELS).map((level) => ({
                language,
                proficiency: level,
            })),
        ),
        questions: questions.map((question) => ({
            id: question.id,
            question_text: question.questionText,
            answer_type: question.answerType,
            expected_answer: question.expectedAnswer,
            is_required: question.isRequired,
            ...(question.answerType === 'selection'
                ? { options: question.options ?? [] }
                : {}),
        })),
    };
}

/** Fields an edit records in the audit log, with the label it shows. */
const AUDITED_FIELDS: [keyof JobPostRecord, string][] = [
    ['jobTitle', 'Job title'],
    ['recruitmentType', 'Recruitment type'],
    ['jobSubcategoryId', 'Sub-category'],
    ['workLocation', 'Work location'],
    ['vacantPositions', 'Vacant positions'],
    ['contractType', 'Contract'],
    ['salaryCurrency', 'Salary currency'],
    ['monthlySalaryMin', 'Salary from'],
    ['monthlySalaryMax', 'Salary to'],
    ['educationLevel', 'Education'],
    ['minExperienceYears', 'Experience from'],
    ['maxExperienceYears', 'Experience to'],
    ['genderRequirement', 'Gender'],
    ['jobDescription', 'Job description'],
    ['otherRequirements', 'Other requirements'],
    ['applicationInstructions', 'Application instructions'],
    ['contactPersonName', 'Contact person'],
    ['contactEmail', 'Contact email'],
    ['contactPhone', 'Contact phone'],
    ['closingDate', 'Closing date'],
    ['isUrgent', 'Urgent'],
];

/**
 * Add job post, and Edit job post when the URL names one: the same four
 * steps, filled in with the saved values.
 */
export default function SystemJobPostCreate({
    jobPostId,
}: {
    jobPostId?: string;
}) {
    const state = useSystemState();
    const existing =
        jobPostId === undefined
            ? undefined
            : (state.jobPosts.find((post) => String(post.id) === jobPostId) ??
              null);
    const existingQuestions = useMemo(
        () =>
            existing
                ? state.jobPostQuestions
                      .filter(
                          (question) =>
                              question.jobPostId === existing.id &&
                              question.deletedAt === null,
                      )
                      .sort((a, b) => a.sortOrder - b.sortOrder)
                : [],
        [existing, state.jobPostQuestions],
    );
    const editable = useMemo(
        () => (existing ? toEditable(existing, existingQuestions) : undefined),
        [existing, existingQuestions],
    );

    if (existing) {
        setLayoutProps({
            breadcrumbs: [
                { title: 'Job posts', href: system.jobPosts() },
                { title: existing.jobTitle, href: jobPostShow(existing.id) },
                { title: 'Edit', href: jobPostEdit(existing.id) },
            ],
        });
    }
    const agencies = useMemo(
        () =>
            visibleAgencies(state.agencies).filter(
                (entry) => entry.suspendedAt === null,
            ),
        [state.agencies],
    );
    const today = useMemo(() => todayIso(), []);

    // The Agency is not part of `JobForm` — the backend derives it from the
    // session — so in this console it is the page's own field, with its own
    // inline error.
    const [agencyId, setAgencyId] = useState<number | null>(
        existing?.agencyId ?? null,
    );
    const [agencyError, setAgencyError] = useState<string>();
    const creatingRef = useRef(false);

    // A job post being edited keeps its agency, even a suspended one.
    const agency =
        agencyId === null
            ? null
            : ((existing ? state.agencies : agencies).find(
                  (entry) => entry.id === agencyId,
              ) ?? null);
    const pathway = agency?.pathway ?? null;

    const options: JobFormOptions = useMemo(() => {
        const lists = state.optionLists;

        return {
            currencies: activeValues(lists.currencies),
            languages: activeValues(lists.languages),
            contract_types: within(
                activeValues(lists.contract_types),
                CONTRACT_TYPES,
            ),
            education_levels: within(
                activeValues(lists.education_levels),
                EDUCATION_LEVELS,
            ),
            genders: within(activeValues(lists.gender_requirement), GENDERS),
            recruitment_types: within(
                activeValues(lists.recruitment_types),
                RECRUITMENT_TYPES,
            ),
            answer_types: within(
                activeValues(lists.question_answer_types),
                ANSWER_TYPES,
            ),
            proficiencies: within(
                activeValues(lists.language_proficiency),
                PROFICIENCY_LEVELS,
            ),
        };
    }, [state.optionLists]);

    /** Categories of the chosen Agency's pathway only (§8.2). */
    const categories: JobPostCategory[] = useMemo(() => {
        if (pathway === null) {
            return [];
        }

        return state.categories
            .filter(
                (category) =>
                    category.pathway === pathway && category.deletedAt === null,
            )
            .sort((a, b) => a.sortOrder - b.sortOrder)
            .map((category) => ({
                id: category.id,
                name: category.categoryName,
                subcategories: categorySubcategories(state, category.id).map(
                    (subcategory) => ({
                        id: subcategory.id,
                        name: subcategory.subcategoryName,
                    }),
                ),
            }));
    }, [state, pathway]);

    const changeAgency = (value: string) => {
        setAgencyError(undefined);
        setAgencyId(Number(value));
    };

    function save(values: JobForm) {
        if (creatingRef.current) {
            return;
        }

        // The select only offers visible Agencies, so a null here means the
        // field was never chosen.
        if (agency === null) {
            setAgencyError('Choose the Agency this job post belongs to.');
            toast.error('Choose the agency first.');
            requestAnimationFrame(() => {
                window.scrollTo({ top: 0, behavior: 'smooth' });
                document.getElementById('job-agency')?.focus();
            });
            return;
        }

        // The schema rejects an empty education level and a missing
        // sub-category before `save` runs; the guards only narrow the
        // validated values for the record.
        if (values.education === '' || values.subcategoryId === null) {
            return;
        }

        if (existing) {
            saveEdit(existing, values);
            return;
        }

        creatingRef.current = true;

        const id = state.nextId;
        const now = new Date().toISOString();
        const title = values.title.trim();
        // The record has no columns for these two yet, so they ride on the
        // audit row rather than being dropped without a trace.
        const jobOrderNumber =
            values.postingType === 'joborder' &&
            values.jobOrderNumber.trim() !== ''
                ? values.jobOrderNumber.trim()
                : null;
        const requiredDocuments = values.requiredDocuments
            .map((document) => document.trim())
            .filter((document) => document !== '');

        const record: JobPostRecord = {
            id,
            agencyId: agency.id,
            // `posted_by_user_id` must belong to the Agency (§8.2), so the
            // job post is filed under the Agency's admin.
            postedByUserId: agency.adminUserId ?? 1,
            recruitmentType: values.postingType,
            jobTitle: title,
            jobSubcategoryId: values.subcategoryId,
            workLocation: values.location.trim(),
            vacantPositions: values.quantity,
            contractType: values.contractDuration,
            salaryCurrency: nullable(values.salaryCurrency),
            monthlySalaryMin: toNumber(values.salaryMin),
            monthlySalaryMax: toNumber(values.salaryMax),
            educationLevel: values.education,
            minExperienceYears: toNumber(values.minExperienceYears),
            maxExperienceYears: toNumber(values.maxExperienceYears),
            genderRequirement: values.gender,
            jobDescription: values.description.trim(),
            otherRequirements: nullable(values.otherRequirements),
            applicationInstructions: nullable(values.applyInstructions),
            contactPersonName: nullable(values.contactName),
            contactEmail: nullable(values.contactEmail),
            contactPhone: nullable(values.contactPhone),
            status: 'pending',
            closingDate: values.closingDate === '' ? null : values.closingDate,
            isUrgent: values.urgent,
            languages: values.languages.map(({ language, proficiency }) => ({
                language,
                proficiency,
            })),
            createdAt: now,
            updatedAt: now,
        };

        const questions: JobPostQuestionRecord[] = values.questions.map(
            (question, index) => ({
                id: id + 1 + index,
                jobPostId: id,
                questionText: question.label.trim(),
                answerType: question.type,
                options:
                    question.type === 'selection'
                        ? question.options?.map((choice) => choice.trim())
                        : [],
                expectedAnswer:
                    question.type === 'yesno'
                        ? nullable(question.answer.toLowerCase())
                        : null,
                isRequired: question.required,
                sortOrder: index,
                answerCount: 0,
                deletedAt: null,
            }),
        );

        const changes: AuditChange[] = [
            { field: 'Job post', from: null, to: title },
            { field: 'Agency', from: null, to: agency.agencyName },
            {
                field: 'Recruitment type',
                from: null,
                to:
                    values.postingType === 'joborder'
                        ? 'Job order'
                        : 'Manpooling',
            },
        ];

        if (record.closingDate !== null) {
            changes.push({
                field: 'Closing date',
                from: null,
                to: record.closingDate,
            });
        }

        if (jobOrderNumber !== null) {
            changes.push({
                field: 'Job order number',
                from: null,
                to: jobOrderNumber,
            });
        }

        if (requiredDocuments.length > 0) {
            changes.push({
                field: 'Required documents',
                from: null,
                to: requiredDocuments.join(', '),
            });
        }

        if (questions.length > 0) {
            changes.push({
                field: 'Screening questions',
                from: 0,
                to: questions.length,
            });
        }

        commitSystemChange({
            action: 'create',
            subjectType: 'job_post',
            subjectId: id,
            subjectLabel: title,
            changes,
            apply: (current) => ({
                ...current,
                nextId: current.nextId + 1 + questions.length,
                jobPosts: [...current.jobPosts, record],
                jobPostQuestions: [...current.jobPostQuestions, ...questions],
            }),
        });

        // Creation has no Undo: the record is live from here, so the toast
        // says what a reader will see on the list.
        const displayStatus = jobPostDisplayStatus(record, today);
        toast.success(
            `“${title}” added to ${agency.agencyName}. It shows as ${DISPLAY_STATUS_LABELS[displayStatus]}.`,
        );
        router.get(system.jobPosts().url, undefined, {
            onFinish: () => {
                creatingRef.current = false;
            },
        });
    }

    function saveEdit(record: JobPostRecord, values: JobForm) {
        if (values.education === '' || values.subcategoryId === null) {
            return;
        }

        const patch: Partial<JobPostRecord> = {
            recruitmentType: values.postingType,
            jobTitle: values.title.trim(),
            jobSubcategoryId: values.subcategoryId,
            workLocation: values.location.trim(),
            vacantPositions: values.quantity,
            contractType: values.contractDuration,
            salaryCurrency: nullable(values.salaryCurrency),
            monthlySalaryMin: toNumber(values.salaryMin),
            monthlySalaryMax: toNumber(values.salaryMax),
            educationLevel: values.education,
            minExperienceYears: toNumber(values.minExperienceYears),
            maxExperienceYears: toNumber(values.maxExperienceYears),
            genderRequirement: values.gender,
            jobDescription: values.description.trim(),
            otherRequirements: nullable(values.otherRequirements),
            applicationInstructions: nullable(values.applyInstructions),
            contactPersonName: nullable(values.contactName),
            contactEmail: nullable(values.contactEmail),
            contactPhone: nullable(values.contactPhone),
            closingDate: values.closingDate === '' ? null : values.closingDate,
            isUrgent: values.urgent,
            languages: values.languages.map(({ language, proficiency }) => ({
                language,
                proficiency,
            })),
        };

        const changes: AuditChange[] = AUDITED_FIELDS.filter(
            ([key]) => record[key] !== patch[key],
        ).map(([key, label]) => ({
            field: label,
            from: record[key] as AuditChange['from'],
            to: patch[key] as AuditChange['to'],
        }));

        if (
            JSON.stringify(record.languages) !== JSON.stringify(patch.languages)
        ) {
            changes.push({ field: 'Languages', from: null, to: null });
        }

        // Kept questions keep their id and answers; new ones get fresh ids;
        // removed ones are archived so answers already given stay readable.
        let nextId = state.nextId;
        const now = new Date().toISOString();
        const kept = new Map<number, JobPostQuestionRecord>();
        const added: JobPostQuestionRecord[] = [];
        values.questions.forEach((question, index) => {
            const fields = {
                questionText: question.label.trim(),
                answerType: question.type,
                options:
                    question.type === 'selection'
                        ? question.options?.map((choice) => choice.trim())
                        : [],
                expectedAnswer:
                    question.type === 'yesno'
                        ? nullable(question.answer.toLowerCase())
                        : null,
                isRequired: question.required,
                sortOrder: index,
            };
            const before = existingQuestions.find(
                (entry) => entry.id === question.questionId,
            );

            if (before) {
                kept.set(before.id, { ...before, ...fields });
            } else {
                added.push({
                    ...fields,
                    id: nextId++,
                    jobPostId: record.id,
                    answerCount: 0,
                    deletedAt: null,
                });
            }
        });
        const questionsChanged =
            added.length > 0 ||
            kept.size !== existingQuestions.length ||
            existingQuestions.some(
                (question) =>
                    JSON.stringify(question) !==
                    JSON.stringify(kept.get(question.id)),
            );

        if (questionsChanged) {
            changes.push({
                field: 'Screening questions',
                from: existingQuestions.length,
                to: values.questions.length,
            });
        }

        if (changes.length === 0) {
            toast('Nothing changed, so there was nothing to save.');
            router.get(jobPostShow(record.id).url);

            return;
        }

        commitSystemChange({
            action: 'update',
            subjectType: 'job_post',
            subjectId: record.id,
            subjectLabel: patch.jobTitle ?? record.jobTitle,
            changes,
            apply: (current) => ({
                ...current,
                nextId,
                jobPosts: current.jobPosts.map((entry) =>
                    entry.id === record.id
                        ? { ...entry, ...patch, updatedAt: now }
                        : entry,
                ),
                jobPostQuestions: [
                    ...current.jobPostQuestions.map((question) => {
                        if (question.jobPostId !== record.id) {
                            return question;
                        }

                        return (
                            kept.get(question.id) ??
                            (question.deletedAt === null
                                ? { ...question, deletedAt: now }
                                : question)
                        );
                    }),
                    ...added,
                ],
            }),
        });

        toast.success(`“${patch.jobTitle}” saved.`);
        router.get(jobPostShow(record.id).url);
    }

    if (existing === null) {
        return (
            <>
                <Head title="Job post" />
                <DashboardPage>
                    <PageHeader title="Job post not found" />
                    <DashboardEmptyState
                        icon={BriefcaseBusiness}
                        title="That job post is no longer in the console"
                        message="Demo data resets whenever the page reloads, so a link opened later will not resolve."
                        onReset={() => router.get(system.jobPosts().url)}
                        resetLabel="Back to job posts"
                    />
                </DashboardPage>
            </>
        );
    }

    const agencyCard = (
        <section className="flex flex-wrap items-center gap-x-6 gap-y-4 rounded-xl border border-[#DBE3E5] bg-white px-6 py-5">
            <div className="flex min-w-0 flex-[1_1_420px] items-start gap-4">
                <span
                    aria-hidden="true"
                    className="mt-6 flex size-12 shrink-0 items-center justify-center rounded-[10px] bg-[#183B56] font-serif text-sm font-extrabold text-[#F3B344]"
                >
                    {agency ? (
                        agency.agencyName
                            .split(/\s+/)
                            .slice(0, 2)
                            .map((word) => word[0])
                            .join('')
                            .toUpperCase()
                    ) : (
                        <Building2 className="size-5" strokeWidth={1.8} />
                    )}
                </span>
                <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                    <label
                        htmlFor="job-agency"
                        className="text-[13px] font-semibold text-[#17334B]"
                    >
                        Agency this job post is for
                        <span className="text-destructive"> *</span>
                    </label>
                    <Select
                        value={agencyId === null ? '' : String(agencyId)}
                        onValueChange={changeAgency}
                        disabled={existing !== undefined}
                    >
                        <SelectTrigger
                            id="job-agency"
                            aria-required
                            aria-invalid={agencyError !== undefined}
                            aria-describedby={
                                agencyError ? 'job-agency-error' : undefined
                            }
                            className="h-11! w-full min-w-0 border-[#DBE3E5] bg-white text-[15px] font-semibold text-[#17334B] focus-visible:ring-2 focus-visible:ring-[var(--teal)]/40"
                            data-testid="select-job-post-agency-new"
                        >
                            <SelectValue placeholder="Choose an agency" />
                        </SelectTrigger>
                        <SelectContent>
                            {(existing && agency ? [agency] : agencies).map(
                                (entry) => (
                                    <SelectItem
                                        key={entry.id}
                                        value={String(entry.id)}
                                        data-testid={`agency-option-${entry.id}`}
                                    >
                                        {entry.agencyName}
                                    </SelectItem>
                                ),
                            )}
                        </SelectContent>
                    </Select>
                    {agencyError ? (
                        <InputError
                            id="job-agency-error"
                            message={agencyError}
                            role="alert"
                            className="mt-0"
                        />
                    ) : (
                        <p className="text-xs text-[#5D7180]">
                            {existing
                                ? 'A job post stays with the agency that posted it.'
                                : 'The job post is filed under this agency. Suspended agencies can’t be picked.'}
                        </p>
                    )}
                </div>
            </div>
            {agency && (
                <div className="flex min-w-0 flex-[1_1_320px] flex-col gap-2">
                    <div className="flex flex-wrap gap-1.5">
                        <span className="rounded-[5px] bg-[#EEF1F3] px-2 py-0.5 text-xs font-semibold text-[#3E5466]">
                            {pathwayLabel(agency.pathway)}
                        </span>
                        <StatusPill tone="success" dot>
                            Active
                        </StatusPill>
                        <span className="rounded-[5px] bg-[#EEF1F3] px-2 py-0.5 text-xs font-semibold text-[#3E5466]">
                            {agency.headquartersCity}
                        </span>
                    </div>
                    <p className="text-[13px] leading-relaxed text-[#5D7180]">
                        Categories in step 1 come from this agency’s pathway (
                        {pathwayLabel(agency.pathway)}). If Contact is left
                        blank, this agency’s contact details are shown.
                    </p>
                </div>
            )}
        </section>
    );

    return (
        <>
            <Head title={existing ? 'Edit job post' : 'Add job post'} />
            <JobPostWizard
                jobPost={editable}
                agency={{
                    id: agency?.id ?? 0,
                    name: agency?.agencyName ?? 'Choose an agency',
                    pathway: agency?.pathway ?? 'landbased',
                }}
                categories={categories}
                employers={[]}
                options={options}
                today={today}
                console={{
                    title: existing ? 'Edit job post' : 'Add job post',
                    subtitle: existing
                        ? 'Four short steps. Changes go live once you save.'
                        : 'Four short steps. You can review everything before it is published.',
                    backHref: existing
                        ? jobPostShow(existing.id).url
                        : system.jobPosts().url,
                    backLabel: existing
                        ? 'Back to job post'
                        : 'Back to job posts',
                    beforeSteps: agencyCard,
                    onPublish: save,
                }}
            />
        </>
    );
}

SystemJobPostCreate.layout = {
    breadcrumbs: [
        {
            title: 'Job posts',
            href: system.jobPosts(),
        },
        {
            title: 'Add job post',
            href: jobPostCreate(),
        },
    ],
};
