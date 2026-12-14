import { Head, setLayoutProps } from '@inertiajs/react';
import { Building2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { JobPostWizard } from '@/components/dashboard/job-post-wizard';
import InputError from '@/components/input-error';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import type { EditableJobPost, JobPostFormProps } from '@/data/job-form';
import * as system from '@/routes/dashboard/system';
import {
    create as jobPostCreate,
    edit as jobPostEdit,
    show as jobPostShow,
    store as jobPostStore,
    update as jobPostUpdate,
} from '@/routes/dashboard/system/job-posts';
import type { Pathway } from '@/types/agency';

/**
 * Add job post, and Edit job post when the server sends one: the agency's own
 * four-step post-a-job form, plus an agency picker because in this console
 * nobody is signed in "as" an agency. The server applies the agency side's
 * rules (`SystemJobPostController::store|update`).
 */

type AgencyOption = {
    id: number;
    name: string;
    pathway: Pathway;
    headquarters_city: string | null;
};

type FormData = Omit<JobPostFormProps, 'jobPost'>;

type Props =
    | { agencies: AgencyOption[]; formData: Record<string, FormData> }
    | (FormData & { jobPost: EditableJobPost; agencyLocked: AgencyOption });

const NO_OPTIONS: FormData['options'] = {
    currencies: [],
    languages: [],
    contract_types: [],
    education_levels: [],
    genders: [],
    recruitment_types: [],
    answer_types: [],
    proficiencies: [],
};

function pathwayLabel(pathway: Pathway): string {
    return pathway === 'landbased' ? 'Landbased' : 'Seabased';
}

export default function SystemJobPostCreate(props: Props) {
    const editing = 'jobPost' in props;
    const agencies = editing ? [props.agencyLocked] : props.agencies;
    const [agencyId, setAgencyId] = useState<number | null>(
        editing ? props.agencyLocked.id : null,
    );
    const [agencyError, setAgencyError] = useState<string>();
    const agency = agencies.find((entry) => entry.id === agencyId) ?? null;
    // Option lists and today's date are the same for every agency.
    const anyForm = editing ? props : Object.values(props.formData).at(0);
    const form: FormData | null = editing
        ? props
        : agencyId === null
          ? null
          : (props.formData[agencyId] ?? null);

    if (editing) {
        setLayoutProps({
            breadcrumbs: [
                { title: 'Job posts', href: system.jobPosts() },
                {
                    title: props.jobPost.job_title,
                    href: jobPostShow(props.jobPost.id),
                },
                { title: 'Edit', href: jobPostEdit(props.jobPost.id) },
            ],
        });
    }

    const changeAgency = (value: string) => {
        setAgencyError(undefined);
        setAgencyId(Number(value));
    };

    function target() {
        if (editing) {
            return {
                url: jobPostUpdate(props.jobPost.id).url,
                method: 'put' as const,
            };
        }

        if (agency === null) {
            setAgencyError('Choose the Agency this job post belongs to.');
            toast.error('Choose the agency first.');
            requestAnimationFrame(() => {
                window.scrollTo({ top: 0, behavior: 'smooth' });
                document.getElementById('job-agency')?.focus();
            });

            return null;
        }

        return {
            url: jobPostStore().url,
            method: 'post' as const,
            data: { agency_id: agency.id },
        };
    }

    const agencyCard = (
        <section className="flex flex-wrap items-center gap-x-6 gap-y-4 rounded-xl border border-[#DBE3E5] bg-white px-6 py-5">
            <div className="flex min-w-0 flex-[1_1_420px] items-start gap-4">
                <span
                    aria-hidden="true"
                    className="mt-6 flex size-12 shrink-0 items-center justify-center rounded-[10px] bg-[#183B56] font-serif text-sm font-extrabold text-[#F3B344]"
                >
                    {agency ? (
                        agency.name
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
                        disabled={editing}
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
                            {(editing && agency ? [agency] : agencies).map(
                                (entry) => (
                                    <SelectItem
                                        key={entry.id}
                                        value={String(entry.id)}
                                        data-testid={`agency-option-${entry.id}`}
                                    >
                                        {entry.name}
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
                            {editing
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
                        {agency.headquarters_city && (
                            <span className="rounded-[5px] bg-[#EEF1F3] px-2 py-0.5 text-xs font-semibold text-[#3E5466]">
                                {agency.headquarters_city}
                            </span>
                        )}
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
            <Head title={editing ? 'Edit job post' : 'Add job post'} />
            <JobPostWizard
                jobPost={editing ? props.jobPost : undefined}
                agency={{
                    id: agency?.id ?? 0,
                    name: agency?.name ?? 'Choose an agency',
                    pathway: agency?.pathway ?? 'landbased',
                }}
                categories={form?.categories ?? []}
                employers={form?.employers ?? []}
                options={(form ?? anyForm)?.options ?? NO_OPTIONS}
                today={(form ?? anyForm)?.today ?? ''}
                console={{
                    title: editing ? 'Edit job post' : 'Add job post',
                    subtitle: editing
                        ? 'Four short steps. Changes go live once you save.'
                        : 'Four short steps. You can review everything before it is published.',
                    backHref: editing
                        ? jobPostShow(props.jobPost.id).url
                        : system.jobPosts().url,
                    backLabel: editing
                        ? 'Back to job post'
                        : 'Back to job posts',
                    beforeSteps: agencyCard,
                    onPublish: target,
                    onServerErrors: (errors) => {
                        if (errors.agency_id) {
                            setAgencyError(errors.agency_id);
                        }
                    },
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
