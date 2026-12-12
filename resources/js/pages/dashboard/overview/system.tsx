import { Head, Link } from '@inertiajs/react';
import {
    BriefcaseBusiness,
    Building2,
    CalendarX,
    ClipboardCheck,
    ShieldAlert,
    TriangleAlert,
    UserX,
    Users,
    type LucideIcon,
} from 'lucide-react';
import { KpiCard, KpiGrid } from '@/components/system/system-kpi-card';
import { SystemPageHeader } from '@/components/system/system-page-header';
import { overview as overviewRoute } from '@/routes/dashboard';
import {
    accounts,
    agencies,
    applicants,
    applications,
    auditLog,
    jobPosts,
} from '@/routes/dashboard/system';
import {
    create as agencyCreate,
    show as agencyShow,
} from '@/routes/dashboard/system/agencies';
import type { SystemOverviewData } from '@/types/overview';
import { DetailCard } from '@/components/dashboard/detail-card';
import { SystemPage } from '@/components/system/system-page';

const ROLE_SLICES = [
    ['applicant', 'Applicants', '#5B8DEF'],
    ['admin', 'Agency admins', '#6A3FB5'],
    ['agency', 'Agency staff', '#0F9A7A'],
    ['superadmin', 'Super admins', '#E5A32B'],
] as const;
const STAGE_ROWS = [
    ['pending', 'Pending', '#9FD3CE'],
    ['reviewed', 'Reviewed', '#6FBDB6'],
    ['shortlisted', 'Shortlisted', '#379F9A'],
    ['for_interview', 'Interview', '#1F6F66'],
    ['endorsed', 'Endorsed', '#0F5A54'],
] as const;
const AVAILABILITY_ROWS = [
    ['immediately', 'Immediately'],
    ['within_2_weeks', 'Within 2 weeks'],
    ['within_1_month', 'Within 1 month'],
    ['more_than_1_month', 'Later'],
    ['none', 'Not set'],
] as const;

const percent = (part: number, whole: number) =>
    whole > 0 ? Math.round((part / whole) * 100) : 0;
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
const capitalize = (value: string) =>
    value.charAt(0).toUpperCase() + value.slice(1);

function BarRow({
    label,
    value,
    of,
    color = '#379F9A',
    labelWidth = 84,
    tall,
}: {
    label: string;
    value: number;
    of: number;
    color?: string;
    labelWidth?: number;
    tall?: boolean;
}) {
    return (
        <div
            className="grid items-center gap-2.5 text-sm"
            style={{ gridTemplateColumns: `${labelWidth}px 1fr 40px` }}
        >
            <span className="text-[#3E5466]">{label}</span>
            <span
                className={`overflow-hidden rounded bg-[#EEF2F4] ${tall ? 'h-[22px]' : 'h-2.5'}`}
            >
                <span
                    className="block h-full rounded"
                    style={{
                        width: `${percent(value, of)}%`,
                        background: color,
                    }}
                />
            </span>
            <b className="text-right text-[#102A43] tabular-nums">{value}</b>
        </div>
    );
}

function Legend({
    color,
    label,
    value,
}: {
    color: string;
    label: string;
    value: number;
}) {
    return (
        <li className="flex items-center gap-2">
            <span
                aria-hidden="true"
                className="size-2.5 shrink-0 rounded-[3px]"
                style={{ background: color }}
            />
            <span className="flex-1 text-[#3E5466]">{label}</span>
            <b className="text-[#102A43] tabular-nums">{value}</b>
        </li>
    );
}

function StackedBar({
    label,
    parts,
    height = 'h-7',
}: {
    label: string;
    parts: { value: number; color: string }[];
    height?: string;
}) {
    const shown = parts.filter((part) => part.value > 0);

    return (
        <div role="img" aria-label={label} className={`flex gap-0.5 ${height}`}>
            {shown.map((part, index) => (
                <span
                    key={part.color}
                    className={`${index === 0 ? 'rounded-l' : ''} ${index === shown.length - 1 ? 'rounded-r' : ''}`}
                    style={{ flex: part.value, background: part.color }}
                />
            ))}
            {shown.length === 0 && (
                <span className="flex-1 rounded bg-[#EEF2F4]" />
            )}
        </div>
    );
}

function Donut({
    slices,
    total,
}: {
    slices: { value: number; color: string }[];
    total: number;
}) {
    const radius = 58;
    const circumference = 2 * Math.PI * radius;
    let offset = 0;

    return (
        <div className="relative size-[156px]">
            <svg viewBox="0 0 160 160" className="size-full" aria-hidden="true">
                <g transform="rotate(-90 80 80)" fill="none" strokeWidth="22">
                    {slices.map((slice) => {
                        const length =
                            total > 0
                                ? (slice.value / total) * circumference
                                : 0;
                        const circle = (
                            <circle
                                key={slice.color}
                                cx="80"
                                cy="80"
                                r={radius}
                                stroke={slice.color}
                                strokeDasharray={`${Math.max(0, length - 2)} ${circumference}`}
                                strokeDashoffset={-offset}
                            />
                        );
                        offset += length;

                        return circle;
                    })}
                </g>
            </svg>
            <span className="absolute inset-0 flex flex-col items-center justify-center leading-[1.1]">
                <b className="font-serif text-[28px] font-extrabold text-[#102A43]">
                    {total}
                </b>
                <span className="text-xs text-[#5D7180]">users</span>
            </span>
        </div>
    );
}

function AttentionRow({
    href,
    icon: Icon,
    tone,
    title,
    note,
    count,
}: {
    href: string;
    icon: LucideIcon;
    tone: [string, string];
    title: string;
    note: string;
    count: number;
}) {
    return (
        <Link
            href={href}
            className="flex min-h-14 items-center gap-3 border-b border-[#EEF2F4] px-5 py-2 text-[#17334B]! last:border-b-0 hover:bg-[#F8FAFA]"
        >
            <span
                aria-hidden="true"
                className="flex size-9 shrink-0 items-center justify-center rounded-lg"
                style={{ background: tone[1], color: tone[0] }}
            >
                <Icon className="size-[18px]" strokeWidth={1.8} />
            </span>
            <span className="min-w-0 flex-1">
                <b className="font-semibold">{title}</b>
                <br />
                <span className="text-[13px] text-[#5D7180]">{note}</span>
            </span>
            <b className="font-serif text-xl text-[#102A43] tabular-nums">
                {count}
            </b>
        </Link>
    );
}

/** Superadmin "Platform overview": every agency, user, post and application. */
export default function DashboardOverviewSystem({
    overview,
}: {
    overview: SystemOverviewData;
}) {
    const { agencies: agencyCounts, users, attention } = overview;
    const posts = overview.job_posts;
    const apps = overview.applications;
    const people = overview.applicants;
    const totals = overview.agency_totals;
    const today = new Date().toLocaleDateString('en-US', {
        weekday: 'long',
        month: 'short',
        day: 'numeric',
    });
    const activeApplications = Object.values(apps.stages).reduce(
        (sum, value) => sum + value,
        0,
    );
    const pathwayTotal =
        (posts.pathways.landbased ?? 0) + (posts.pathways.seabased ?? 0);
    const attentionRows = [
        {
            href: agencies().url,
            icon: ShieldAlert,
            tone: ['#C4373C', '#FCEDEC'] as [string, string],
            title: 'Licences to verify',
            note: 'DMW licence not yet confirmed',
            count: attention.unverified_agencies,
        },
        {
            href: agencies().url,
            icon: TriangleAlert,
            tone: ['#C4373C', '#FCEDEC'] as [string, string],
            title: 'Suspended agency with a live job post',
            note: attention.suspended_example
                ? `${attention.suspended_example}${attention.suspended_with_live_posts > 1 ? ` and ${attention.suspended_with_live_posts - 1} more` : ''}`
                : 'Live posts from suspended agencies',
            count: attention.suspended_with_live_posts,
        },
        {
            href: jobPosts().url,
            icon: CalendarX,
            tone: ['#A86A0C', '#FDF1DE'] as [string, string],
            title: 'Expired job posts not closed',
            note: 'Past the closing date, still open in the list',
            count: attention.expired_posts,
        },
        {
            href: accounts().url,
            icon: UserX,
            tone: ['#3E5466', '#EEF1F3'] as [string, string],
            title: 'Suspended accounts',
            note: 'Cannot sign in until restored',
            count: attention.suspended_users,
        },
    ].filter((row) => row.count > 0);

    return (
        <>
            <Head title="Platform overview" />
            <SystemPage className="text-[#17334B]">
                <SystemPageHeader
                    title="Platform overview"
                    subtitle={`${today} · Agencies, users, job posts and applications across the whole platform.`}
                    action={{ label: 'Add agency', href: agencyCreate() }}
                />

                <KpiGrid>
                    <KpiCard
                        label="Agencies"
                        value={agencyCounts.total}
                        caption={`${agencyCounts.active} active · ${agencyCounts.suspended} suspended`}
                        icon={Building2}
                        tone="blue"
                    />
                    <KpiCard
                        label="Users"
                        value={users.total}
                        caption={`${users.active} can sign in · ${users.suspended} suspended`}
                        icon={Users}
                        tone="teal"
                    />
                    <KpiCard
                        label="Active job posts"
                        value={`${posts.active} / ${posts.total}`}
                        caption={`${posts.expired} expired · ${posts.closed} closed`}
                        icon={BriefcaseBusiness}
                        tone="green"
                    />
                    <KpiCard
                        label="Applications"
                        value={apps.total}
                        caption={`${apps.interview} in interview · ${apps.hired} hired`}
                        icon={ClipboardCheck}
                        tone="purple"
                    />
                </KpiGrid>

                <div className="flex flex-wrap items-stretch gap-4">
                    <DetailCard
                        title="Needs attention"
                        subtitle="Things only a super admin can sort out"
                        className="flex-[1.3_1_380px]"
                    >
                        {attentionRows.length ? (
                            attentionRows.map((row) => (
                                <AttentionRow key={row.title} {...row} />
                            ))
                        ) : (
                            <p className="px-5 py-6 text-sm text-[#5D7180]">
                                Nothing needs you right now.
                            </p>
                        )}
                    </DetailCard>

                    <DetailCard
                        title="Users by role"
                        subtitle={`All ${users.total} accounts`}
                        more={{ label: 'Accounts', href: accounts().url }}
                        className="flex-[1_1_300px]"
                    >
                        <div className="flex flex-1 flex-col items-center gap-[18px] p-5">
                            <Donut
                                total={users.total}
                                slices={ROLE_SLICES.map(([role, , color]) => ({
                                    value: users.roles[role],
                                    color,
                                }))}
                            />
                            <ul className="grid gap-x-4 gap-y-2 self-stretch text-[13px] sm:grid-cols-2">
                                {ROLE_SLICES.map(([role, label, color]) => (
                                    <Legend
                                        key={role}
                                        color={color}
                                        label={label}
                                        value={users.roles[role]}
                                    />
                                ))}
                            </ul>
                        </div>
                    </DetailCard>

                    <DetailCard
                        title="Job posts"
                        subtitle={`All ${posts.total}, by status`}
                        more={{ label: 'Job posts', href: jobPosts().url }}
                        className="flex-[1_1_300px]"
                    >
                        <div className="flex flex-1 flex-col gap-4 p-5">
                            <StackedBar
                                label={`Stacked bar: ${posts.active} active, ${posts.expired} expired, ${posts.closed} closed`}
                                parts={[
                                    { value: posts.active, color: '#0F9A7A' },
                                    { value: posts.expired, color: '#C4373C' },
                                    { value: posts.closed, color: '#9AA8B3' },
                                ]}
                            />
                            <ul className="flex flex-col gap-2 text-sm">
                                <Legend
                                    color="#0F9A7A"
                                    label="Active, taking applications"
                                    value={posts.active}
                                />
                                <Legend
                                    color="#C4373C"
                                    label="Expired"
                                    value={posts.expired}
                                />
                                <Legend
                                    color="#9AA8B3"
                                    label="Closed"
                                    value={posts.closed}
                                />
                            </ul>
                            <div className="mt-auto flex flex-col gap-2 border-t border-[#EEF2F4] pt-3.5">
                                <span className="text-xs font-semibold tracking-[0.08em] text-[#5D7180] uppercase">
                                    By pathway
                                </span>
                                <BarRow
                                    label="Landbased"
                                    value={posts.pathways.landbased ?? 0}
                                    of={pathwayTotal}
                                />
                                <BarRow
                                    label="Seabased"
                                    value={posts.pathways.seabased ?? 0}
                                    of={pathwayTotal}
                                />
                            </div>
                        </div>
                    </DetailCard>
                </div>

                <DetailCard
                    title="Agencies at a glance"
                    subtitle="Seats, job posts, applications and rating for the busiest agencies"
                    more={{ label: 'All agencies', href: agencies().url }}
                >
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[760px] table-fixed border-collapse text-sm">
                            <thead>
                                <tr className="bg-[#F4F7F8] text-left text-[11px] font-semibold tracking-[0.08em] text-[#3E5466] uppercase [&_th]:border-b [&_th]:border-[#DBE3E5] [&_th]:px-3 [&_th]:py-3">
                                    <th scope="col" className="w-[30%] pl-5!">
                                        Agency
                                    </th>
                                    <th scope="col" className="w-[12%]">
                                        Status
                                    </th>
                                    <th scope="col" className="w-[20%]">
                                        Staff seats
                                    </th>
                                    <th
                                        scope="col"
                                        className="w-[13%] text-right"
                                    >
                                        Active posts
                                    </th>
                                    <th
                                        scope="col"
                                        className="w-[12%] text-right"
                                    >
                                        Applications
                                    </th>
                                    <th
                                        scope="col"
                                        className="w-[13%] pr-5! text-right"
                                    >
                                        Rating
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="[&_td]:h-[60px] [&_td]:border-b [&_td]:border-[#DBE3E5] [&_td]:px-3 [&_td]:py-2 [&_th]:border-b [&_th]:border-[#DBE3E5]">
                                {overview.agency_rows.map((agency) => (
                                    <tr key={agency.id}>
                                        <th
                                            scope="row"
                                            className="py-2 pr-3 pl-5 text-left font-normal"
                                        >
                                            <Link
                                                href={agencyShow(agency.id)}
                                                className="text-[15px] font-semibold text-[#102A43]! hover:text-[#1F6F66]!"
                                            >
                                                {agency.name}
                                            </Link>
                                            <br />
                                            <span className="text-xs text-[#5D7180]">
                                                {agency.city} ·{' '}
                                                {capitalize(agency.pathway)}
                                            </span>
                                        </th>
                                        <td>
                                            <span
                                                className={`rounded-[5px] px-2 py-[3px] text-xs font-semibold ${agency.suspended ? 'bg-[#FDF1DE] text-[#8A5308]' : 'bg-[#E2F3EA] text-[#1F7A4D]'}`}
                                            >
                                                {agency.suspended
                                                    ? 'Suspended'
                                                    : 'Active'}
                                            </span>
                                        </td>
                                        <td>
                                            <div className="flex items-center gap-2.5">
                                                <span className="h-2 flex-1 overflow-hidden rounded bg-[#EEF2F4]">
                                                    <span
                                                        className="block h-full rounded bg-[#379F9A]"
                                                        style={{
                                                            width: `${Math.min(100, percent(agency.staff, agency.seats))}%`,
                                                        }}
                                                    />
                                                </span>
                                                <span className="whitespace-nowrap">
                                                    <b>{agency.staff}</b> /{' '}
                                                    {agency.seats}
                                                </span>
                                            </div>
                                        </td>
                                        <td className="text-right">
                                            <b
                                                className={
                                                    agency.suspended &&
                                                    agency.active_posts > 0
                                                        ? 'text-[#C4373C]'
                                                        : undefined
                                                }
                                            >
                                                {agency.active_posts}
                                            </b>{' '}
                                            <span className="text-[#5D7180]">
                                                of {agency.posts}
                                            </span>
                                        </td>
                                        <td className="text-right tabular-nums">
                                            {agency.applications}
                                        </td>
                                        <td className="pr-5! text-right">
                                            {agency.rating !== null ? (
                                                <>
                                                    <span className="text-[#E5A32B]">
                                                        ★
                                                    </span>{' '}
                                                    {agency.rating.toFixed(1)}{' '}
                                                    <span className="text-[#5D7180]">
                                                        ({agency.reviews})
                                                    </span>
                                                </>
                                            ) : (
                                                <span className="text-[#5D7180]">
                                                    No reviews
                                                </span>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                            <tfoot>
                                <tr className="h-12 bg-[#F4F7F8] font-bold text-[#102A43] [&_td]:px-3">
                                    <th
                                        scope="row"
                                        className="pr-3 pl-5 text-left"
                                    >
                                        All agencies
                                    </th>
                                    <td />
                                    <td>
                                        {totals.staff} / {totals.seats} seats
                                        used
                                    </td>
                                    <td className="text-right">
                                        {totals.active_posts} of {totals.posts}
                                    </td>
                                    <td className="text-right">
                                        {totals.applications}
                                    </td>
                                    <td className="pr-5! text-right">
                                        {totals.rating !== null
                                            ? `★ ${totals.rating.toFixed(1)} (${totals.reviews})`
                                            : 'No reviews'}
                                    </td>
                                </tr>
                            </tfoot>
                        </table>
                    </div>
                </DetailCard>

                <div className="flex flex-wrap items-stretch gap-4">
                    <DetailCard
                        title="Applications by stage"
                        subtitle={`${activeApplications} in the pipeline, every agency`}
                        more={{
                            label: 'Applications',
                            href: applications().url,
                        }}
                        className="flex-[1_1_320px]"
                    >
                        <ol className="flex flex-col gap-2.5 px-5 pt-4 pb-5">
                            {STAGE_ROWS.map(([stage, label, color]) => (
                                <li key={stage}>
                                    <BarRow
                                        label={label}
                                        value={apps.stages[stage]}
                                        of={activeApplications}
                                        color={color}
                                        tall
                                    />
                                </li>
                            ))}
                        </ol>
                        {apps.not_selected > 0 && (
                            <div className="mx-5 mt-auto mb-5 rounded-md bg-[#F4F7F8] px-3 py-2.5 text-[13px] text-[#3E5466]">
                                {plural(apps.not_selected, 'application')}{' '}
                                {apps.not_selected === 1 ? 'was' : 'were'} not
                                selected.
                            </div>
                        )}
                    </DetailCard>

                    <DetailCard
                        title="Applicants"
                        subtitle={plural(people.total, 'profile')}
                        more={{ label: 'Applicants', href: applicants().url }}
                        className="flex-[1_1_300px]"
                    >
                        <div className="flex flex-1 flex-col gap-[18px] px-5 pt-4 pb-5">
                            <div className="flex flex-col gap-2">
                                <span className="text-xs font-semibold tracking-[0.08em] text-[#5D7180] uppercase">
                                    Preferred pathway
                                </span>
                                <StackedBar
                                    height="h-[22px]"
                                    label={`Stacked bar: ${people.pathways.landbased} landbased, ${people.pathways.seabased} seabased, ${people.pathways.none} no preference`}
                                    parts={[
                                        {
                                            value: people.pathways.landbased,
                                            color: '#379F9A',
                                        },
                                        {
                                            value: people.pathways.seabased,
                                            color: '#183B56',
                                        },
                                        {
                                            value: people.pathways.none,
                                            color: '#C9D2D8',
                                        },
                                    ]}
                                />
                                <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-[13px] text-[#3E5466] [&_li]:flex-none">
                                    <Legend
                                        color="#379F9A"
                                        label="Landbased"
                                        value={people.pathways.landbased}
                                    />
                                    <Legend
                                        color="#183B56"
                                        label="Seabased"
                                        value={people.pathways.seabased}
                                    />
                                    <Legend
                                        color="#C9D2D8"
                                        label="No preference"
                                        value={people.pathways.none}
                                    />
                                </ul>
                            </div>
                            <div className="flex flex-col gap-2">
                                <span className="text-xs font-semibold tracking-[0.08em] text-[#5D7180] uppercase">
                                    Available to start
                                </span>
                                {AVAILABILITY_ROWS.map(([key, label]) => (
                                    <BarRow
                                        key={key}
                                        label={label}
                                        value={people.availability[key]}
                                        of={people.total}
                                        color={
                                            key === 'none'
                                                ? '#9AA8B3'
                                                : '#379F9A'
                                        }
                                        labelWidth={110}
                                    />
                                ))}
                            </div>
                        </div>
                    </DetailCard>

                    <DetailCard
                        title="Recent changes"
                        subtitle="From the audit log"
                        more={{ label: 'Audit log', href: auditLog().url }}
                        className="flex-[1.2_1_340px]"
                    >
                        {overview.recent.length ? (
                            <ol className="px-5 pt-2 pb-4">
                                {overview.recent.map((entry) => {
                                    const at = new Date(entry.created_at);

                                    return (
                                        <li
                                            key={entry.id}
                                            className="grid grid-cols-[72px_1fr] gap-3 border-b border-[#EEF2F4] py-2.5 last:border-b-0"
                                        >
                                            <span className="text-xs leading-[1.4] text-[#5D7180]">
                                                {at.toLocaleDateString(
                                                    'en-US',
                                                    {
                                                        month: 'short',
                                                        day: 'numeric',
                                                    },
                                                )}
                                                <br />
                                                {at.toLocaleTimeString(
                                                    'en-US',
                                                    {
                                                        hour: 'numeric',
                                                        minute: '2-digit',
                                                    },
                                                )}
                                            </span>
                                            <span>
                                                <b className="font-semibold">
                                                    {entry.action}{' '}
                                                    {entry.subject.toLowerCase()}
                                                </b>{' '}
                                                <span className="text-[#3E5466]">
                                                    #{entry.subject_id}
                                                </span>
                                                <br />
                                                <span className="text-[13px] text-[#5D7180]">
                                                    {entry.change ??
                                                        (entry.actor
                                                            ? `By ${entry.actor}`
                                                            : '')}
                                                </span>
                                            </span>
                                        </li>
                                    );
                                })}
                            </ol>
                        ) : (
                            <p className="px-5 py-6 text-sm text-[#5D7180]">
                                No changes recorded yet.
                            </p>
                        )}
                    </DetailCard>
                </div>
            </SystemPage>
        </>
    );
}

DashboardOverviewSystem.layout = {
    breadcrumbs: [{ title: 'Overview', href: overviewRoute() }],
};
