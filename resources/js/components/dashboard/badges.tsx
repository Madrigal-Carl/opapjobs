import type { ReactNode } from 'react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { STATUS_LABELS, type EffectiveStatus } from '@/data/job-attributes';
import type { AccountStatus } from '@/types/account';
import type { Pathway } from '@/types/agency';
import type { ApplicationStage } from '@/types/application';
import {
    INTERVIEW_STATUS_LABELS,
    type InterviewStatusValue,
} from '@/types/dashboard-interview';
import type { JobPostDisplayStatus } from '@/types/job-post';

/**
 * Generic pill primitive: a light tint of the tone's hue with dark text
 * and an optional leading dot. The text label is always rendered, so
 * colour is never the only signal.
 */
export type StatusPillTone =
    | 'success'
    | 'neutral'
    | 'warning'
    | 'danger'
    | 'info'
    | 'teal'
    | 'navy'
    | 'indigo'
    | 'blue';

const pillToneClasses: Record<
    StatusPillTone,
    { container: string; dot: string }
> = {
    success: {
        container: 'border-transparent bg-[#E2F3EA] text-[#1F7A4D]',
        dot: 'bg-[#1F8A5B]',
    },
    neutral: {
        container: 'border-transparent bg-[#EEF1F3] text-[#3E5466]',
        dot: 'bg-[#9AA8B3]',
    },
    warning: {
        container: 'border-transparent bg-[#FDF5E3] text-[#A86A0C]',
        dot: 'bg-[#E5A32B]',
    },
    danger: {
        container: 'border-transparent bg-[#FCEDEC] text-[#C4373C]',
        dot: 'bg-[#C4373C]',
    },
    info: {
        container: 'border-transparent bg-[#E6EBF0] text-[#183B56]',
        dot: 'bg-[#379F9A]',
    },
    teal: {
        container: 'border-transparent bg-[#D9EEEB] text-[#1F6F66]',
        dot: 'bg-[#379F9A]',
    },
    navy: {
        container: 'border-transparent bg-[#E6EBF0] text-[#183B56]',
        dot: 'bg-[#183B56]',
    },
    indigo: {
        container: 'border-transparent bg-[#E3E8F7] text-[#3B4A8F]',
        dot: 'bg-[#3B4A8F]',
    },
    blue: {
        container: 'border-transparent bg-[#E5EDFB] text-[#2556B0]',
        dot: 'bg-[#2556B0]',
    },
};

type StatusPillProps = {
    tone: StatusPillTone;
    /** Renders the leading 6px dot. */
    dot?: boolean;
    /** 'md' (default) is 12px/600 at ~24px high, 'sm' is 11px at ~20px. */
    size?: 'sm' | 'md';
    dotClassName?: string;
    children: ReactNode;
    className?: string;
    'data-testid'?: string;
};

export function StatusPill({
    tone,
    dot = false,
    size = 'md',
    dotClassName,
    children,
    className,
    ...props
}: StatusPillProps) {
    return (
        <Badge
            variant="outline"
            className={cn(
                'h-auto gap-1.5 rounded-[5px] font-semibold whitespace-nowrap',
                size === 'sm'
                    ? 'px-2 py-0.5 text-[11px]'
                    : 'px-2.5 py-[3px] text-xs',
                pillToneClasses[tone].container,
                className,
            )}
            {...props}
        >
            {dot && (
                <span
                    className={cn(
                        'size-1.5 shrink-0 rounded-full',
                        pillToneClasses[tone].dot,
                        dotClassName,
                    )}
                    aria-hidden="true"
                />
            )}
            {children}
        </Badge>
    );
}

/**
 * Badges use a light tint of their hue with dark text, so a table row
 * stays calm and scannable. Only genuinely terminal or alert states
 * (Endorsed, Urgent) use a solid fill, which keeps them standing out.
 * Every badge always carries its text label, so colour is never the
 * only signal.
 */
const stageClasses: Record<ApplicationStage, string> = {
    Pending: 'border-transparent bg-[#FDF5E3] text-[#A86A0C]',
    Reviewed: 'border-transparent bg-[#D9EEEB] text-[#1F6F66]',
    Shortlisted: 'border-transparent bg-[#EEF1F3] text-[#3E5466]',
    'For Interview': 'border-transparent bg-[#E6EBF0] text-[#183B56]',
    Endorsed: 'border-transparent bg-[#2B8580] text-white',
    'Not Selected': 'border-transparent bg-[#FCEDEC] text-[#C4373C]',
    Withdrawn: 'border-[#DBE3E5] bg-white text-[#3E5466]',
};

export function StageBadge({ stage }: { stage: ApplicationStage }) {
    return (
        <Badge
            variant="outline"
            className={cn(
                'h-auto rounded-[5px] px-2.5 py-[3px] text-xs font-semibold',
                stageClasses[stage],
            )}
        >
            {stage}
        </Badge>
    );
}

export function PathwayBadge({
    pathway,
    className,
}: {
    pathway: Pathway;
    className?: string;
}) {
    return (
        <Badge
            variant="outline"
            className={cn(
                'h-auto rounded-[5px] px-2 py-[3px] text-xs font-semibold',
                pathway === 'landbased'
                    ? 'border-transparent bg-[#E3F2E6] text-[#2A6B3A]'
                    : 'border-transparent bg-[#E2EDFA] text-[#1D5A94]',
                className,
            )}
        >
            {pathway === 'landbased' ? 'Landbased' : 'Seabased'}
        </Badge>
    );
}

export function AccountStatusBadge({ status }: { status: AccountStatus }) {
    return (
        <Badge
            variant="outline"
            className={cn(
                'h-auto rounded-[5px] border-transparent px-2.5 py-[3px] text-xs font-semibold capitalize',
                {
                    active: 'bg-[#E2F3EA] text-[#1F7A4D]',
                    suspended: 'bg-[#FCEDEC] text-[#C4373C]',
                    archived: 'bg-[#EEF1F3] text-[#3E5466]',
                }[status],
            )}
        >
            {status}
        </Badge>
    );
}

const statusTone: Record<
    EffectiveStatus | JobPostDisplayStatus,
    StatusPillTone
> = {
    active: 'success',
    published: 'success',
    expired: 'warning',
    closed: 'danger',
    archived: 'warning',
};

export function JobPostStatusBadge({
    status,
}: {
    status: EffectiveStatus | JobPostDisplayStatus;
}) {
    return (
        <StatusPill
            tone={statusTone[status]}
            dot
            dotClassName={
                status === 'archived' ? 'bg-[var(--neutral-dot)]/60' : undefined
            }
            data-testid={`badge-status-${status}`}
        >
            {status === 'active' ? 'Active' : STATUS_LABELS[status]}
        </StatusPill>
    );
}

export { JobPostStatusBadge as ListingStatusBadge };

const interviewStatusTone: Record<InterviewStatusValue, StatusPillTone> = {
    scheduled: 'warning',
    attended: 'success',
    not_attended: 'danger',
    cancelled: 'neutral',
    rescheduled: 'indigo',
};

export function InterviewStatusBadge({
    status,
}: {
    status: InterviewStatusValue;
}) {
    return (
        <StatusPill
            tone={interviewStatusTone[status]}
            dot
            data-testid={`badge-interview-${status}`}
        >
            {INTERVIEW_STATUS_LABELS[status]}
        </StatusPill>
    );
}

export function ClosingSoonBadge() {
    return (
        <Badge
            variant="outline"
            className="border-transparent bg-[var(--amber)]/25 text-[var(--navy)]"
            data-testid="badge-closing-soon"
        >
            Closing soon
        </Badge>
    );
}

export function FeaturedBadge() {
    return (
        <Badge
            variant="outline"
            className="border-transparent bg-[var(--amber)]/20 text-[var(--navy)]"
        >
            Featured
        </Badge>
    );
}

export function PostingTypeBadge({
    postingType,
    labels,
}: {
    postingType: 'joborder' | 'manpooling';
    labels: Record<'joborder' | 'manpooling', string>;
}) {
    return (
        <StatusPill
            tone={postingType === 'manpooling' ? 'indigo' : 'teal'}
            data-testid={`badge-posting-type-${postingType}`}
        >
            {labels[postingType]}
        </StatusPill>
    );
}
