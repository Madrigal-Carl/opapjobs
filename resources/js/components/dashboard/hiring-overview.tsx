import { Link, router } from '@inertiajs/react';
import {
    CalendarClock,
    CalendarX,
    ChevronRight,
    ClipboardCheck,
    Clock,
    FileSearch,
} from 'lucide-react';
import { KpiCard, KpiGrid } from '@/components/dashboard/kpi-card';
import { PageHeader } from '@/components/dashboard/page-header';
import { useInitials } from '@/hooks/use-initials';
import { groupTrend } from '@/lib/trend';
import { cn } from '@/lib/utils';
import { show as agencyPage } from '@/routes/agencies';
import {
    accounts,
    applications,
    jobs,
    overview,
    schedule,
} from '@/routes/dashboard';
import { show as applicationPage } from '@/routes/dashboard/applications';
import { create as postJob } from '@/routes/dashboard/jobs';
import type { HiringOverviewData } from '@/types/overview';
import { DetailCard } from '@/components/dashboard/detail-card';
import { DashboardPage } from '@/components/dashboard/page';
import { Button } from '@/components/ui/button';

const DAY = 86_400_000;
const shortDate = (iso: string) =>
    new Date(`${iso.slice(0, 10)}T00:00:00`).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
    });
const daysSince = (iso: string) =>
    Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / DAY));
const daysUntil = (date: string) =>
    Math.ceil((new Date(`${date}T23:59:59`).getTime() - Date.now()) / DAY);
const clock = (iso: string) =>
    new Date(iso)
        .toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
        .replace(/\s?[AP]M$/, '');
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

const RED = { bg: '#FCEDEC', ink: '#C4373C' };
const AMBER = { bg: '#FDF5E3', ink: '#A86A0C' };
const GREY = { bg: '#EEF1F3', ink: '#3E5466' };
const FUNNEL_RAMP = ['#A9DDD8', '#6FC3BB', '#1A9A93', '#14786F', '#0D5650'];
const HEAT = ['#F4F7F8', '#D3EDEA', '#8ED1CB', '#1A9A93'];

export function HiringOverview({ data }: { data: HiringOverviewData }) {
    const initials = useInitials();
    const { kpis, funnel, interviews } = data;
    const now = new Date();
    const hour = now.getHours();
    const greeting =
        hour < 12
            ? 'Good morning'
            : hour < 18
              ? 'Good afternoon'
              : 'Good evening';
    const todayIso = now.toLocaleDateString('en-CA');

    const setPeriod = (period: number) =>
        router.get(
            overview().url,
            { period },
            { preserveScroll: true, preserveState: true, only: ['overview'] },
        );

    // Trend: one column per day, or per week for 90 days so columns stay readable.
    const perWeek = data.period > 30;
    const trend = groupTrend(data.trend, perWeek ? 7 : 1);
    const span = (d: (typeof trend)[number]) =>
        d.date === d.endDate
            ? shortDate(d.date)
            : `${shortDate(d.date)}–${shortDate(d.endDate)}`;
    const peakValue = Math.max(0, ...trend.map((d) => d.applications));
    const peak = trend.findIndex((d) => d.applications === peakValue);
    const yMax = Math.max(3, Math.ceil(peakValue / 3) * 3);
    const totalApps = trend.reduce((sum, d) => sum + d.applications, 0);
    const totalEndorsed = trend.reduce((sum, d) => sum + d.endorsed, 0);
    const tickIndexes = [0, 0.25, 0.5, 0.75, 1].map((f) =>
        Math.round(f * (trend.length - 1)),
    );

    // Funnel
    const funnelRows: [string, number][] = [
        ['Applied', funnel.applied],
        ['Reviewed', funnel.reviewed],
        ['Shortlisted', funnel.shortlisted],
        ['Interviewed', funnel.interviewed],
        ['Endorsed', funnel.endorsed],
    ];
    const pct = (n: number, of: number) =>
        of > 0 ? Math.round((n / of) * 100) : 0;

    // Review speed
    const speed = data.review_speed;
    const speedMax = Math.max(
        4,
        Math.ceil(Math.max(0, ...speed.map((w) => w.days ?? 0)) / 2) * 2,
    );
    const current = speed.at(-1)?.days ?? null;
    const first = speed.find((w) => w.days !== null)?.days ?? null;
    const delta =
        current !== null && first !== null && speed[0].days !== null
            ? Math.round((current - first) * 10) / 10
            : null;

    const wait = (iso: string) => {
        const d = daysSince(iso);
        const tone = d >= 3 ? RED : d >= 1 ? AMBER : GREY;

        return { label: d === 0 ? 'Today' : plural(d, 'day'), ...tone };
    };

    const resultsNote = () => {
        if (!kpis.oldest_result_at) {
            return 'Nothing waiting';
        }

        return daysSince(kpis.oldest_result_at) <= 1
            ? 'From yesterday'
            : `Since ${shortDate(kpis.oldest_result_at)}`;
    };

    const C = 2 * Math.PI * 20;
    const rating = data.rating;
    const team = data.team;
    const teamMax = Math.max(
        1,
        ...(team?.members.map((m) => m.reviewed) ?? [1]),
    );

    const seen = (iso: string | null) => {
        if (!iso) {
            return 'Never signed in';
        }

        const d = daysSince(iso);

        return d === 0 ? 'Today' : `${plural(d, 'day')} ago`;
    };

    const subtitle = [
        now.toLocaleDateString('en-US', {
            weekday: 'long',
            month: 'short',
            day: 'numeric',
            year: 'numeric',
        }),
        `${kpis.new_applications} to review`,
        `${plural(kpis.interviews_today, 'interview')} today`,
        `${plural(kpis.closing_soon, 'job')} closing soon`,
    ].join(' · ');

    return (
        <DashboardPage className="text-base text-[#17334B]">
            <PageHeader
                title={`${greeting}, ${data.first_name}`}
                subtitle={subtitle}
                actions={
                    <div
                        role="group"
                        aria-label="Period"
                        className="inline-flex rounded-lg border border-[#DBE3E5] bg-[#F4F7F8] p-[3px]"
                    >
                        {[7, 30, 90].map((period) => (
                            <button
                                key={period}
                                type="button"
                                aria-pressed={data.period === period}
                                onClick={() => setPeriod(period)}
                                className={cn(
                                    'h-[38px] cursor-pointer rounded-md px-3.5 text-[15px]',
                                    data.period === period
                                        ? 'bg-white font-semibold text-[#102A43] shadow-[0_1px_2px_rgba(16,42,67,.12)]'
                                        : 'text-[#3E5466]',
                                )}
                            >
                                {period} days
                            </button>
                        ))}
                    </div>
                }
                action={{ label: 'Post a job', href: postJob() }}
            />

            <KpiGrid>
                <KpiCard
                    variant="panel"
                    label="New applications"
                    value={kpis.new_applications}
                    caption={
                        kpis.oldest_submitted_at
                            ? `Oldest waiting ${plural(daysSince(kpis.oldest_submitted_at), 'day')}`
                            : 'Nothing waiting'
                    }
                    icon={FileSearch}
                    tone="red"
                />
                <KpiCard
                    variant="panel"
                    label="Interviews today"
                    value={kpis.interviews_today}
                    caption={
                        kpis.next_interview_at
                            ? `Next at ${new Date(kpis.next_interview_at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`
                            : 'None left today'
                    }
                    icon={CalendarClock}
                    tone="teal"
                />
                <KpiCard
                    variant="panel"
                    label="Results to record"
                    value={kpis.results_to_record}
                    caption={resultsNote()}
                    icon={ClipboardCheck}
                    tone="amber"
                />
                <KpiCard
                    variant="panel"
                    label="Jobs closing soon"
                    value={kpis.closing_soon}
                    caption="Within 7 days"
                    icon={CalendarX}
                    tone="purple"
                />
            </KpiGrid>

            <div className="flex flex-wrap items-stretch gap-5">
                <DetailCard
                    title="Applications and endorsements"
                    subtitle={`Per ${perWeek ? 'week' : 'day'} · last ${data.period} days`}
                    className="flex flex-[2_1_560px] flex-col"
                    aside={
                        <div className="flex gap-4 text-sm text-[#3E5466]">
                            <span className="inline-flex items-center gap-1.5">
                                <span className="size-2.5 rounded-[2px] bg-[#1A9A93]" />
                                Applications{' '}
                                <b className="text-[#102A43]">{totalApps}</b>
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                                <span className="size-2 rounded-full bg-[#4F63C9]" />
                                Endorsed{' '}
                                <b className="text-[#102A43]">
                                    {totalEndorsed}
                                </b>
                            </span>
                        </div>
                    }
                >
                    <div className="flex flex-1 gap-2.5 px-5 pt-5 pb-4">
                        <div className="flex h-[220px] flex-col justify-between text-right text-[13px] text-[#5D7180]">
                            {[yMax, (yMax * 2) / 3, yMax / 3, 0].map((n) => (
                                <span key={n}>{Math.round(n)}</span>
                            ))}
                        </div>
                        <div className="flex min-w-0 flex-1 flex-col gap-2">
                            <div className="relative h-[220px] border-b border-[#C9D3D8] bg-[repeating-linear-gradient(to_bottom,#EEF2F4_0,#EEF2F4_1px,transparent_1px,transparent_73px)]">
                                <div
                                    role="img"
                                    aria-label={`Applications per ${perWeek ? 'week' : 'day'}, ${trend.length > 0 ? `${shortDate(trend[0].date)} to ${shortDate(trend[trend.length - 1].endDate)}` : ''}, as columns. ${totalEndorsed} endorsements, marked with blue dots.`}
                                    className="absolute inset-0 flex items-end gap-[3px]"
                                >
                                    {trend.map((d, i) => (
                                        <span
                                            key={d.date}
                                            title={`${span(d)} · ${plural(d.applications, 'application')}${d.endorsed ? ` · ${d.endorsed} endorsed` : ''}`}
                                            className="min-w-0 flex-1 rounded-t-[3px]"
                                            style={{
                                                height: `${Math.round((d.applications / yMax) * 100)}%`,
                                                background:
                                                    i === peak
                                                        ? '#14786F'
                                                        : '#1A9A93',
                                            }}
                                        />
                                    ))}
                                </div>
                                {peakValue > 0 && (
                                    <span
                                        className="absolute -top-1.5 -translate-x-1/2 rounded-lg bg-[#102A43] px-2.5 py-1 text-[13px] whitespace-nowrap text-white shadow-[0_2px_8px_rgba(16,42,67,.18)]"
                                        style={{
                                            left: `clamp(110px, ${(((peak + 0.5) / trend.length) * 100).toFixed(1)}%, calc(100% - 110px))`,
                                        }}
                                    >
                                        {span(trend[peak])} · <b>{peakValue}</b>{' '}
                                        {peakValue === 1
                                            ? 'application'
                                            : 'applications'}{' '}
                                        · <b>{trend[peak].endorsed}</b> endorsed
                                    </span>
                                )}
                            </div>
                            <div
                                aria-hidden="true"
                                className="flex h-2.5 gap-[3px]"
                            >
                                {trend.map((d) => (
                                    <span
                                        key={d.date}
                                        className="flex min-w-0 flex-1 justify-center"
                                    >
                                        {d.endorsed > 0 && (
                                            <span className="size-2 shrink-0 rounded-full bg-[#4F63C9]" />
                                        )}
                                    </span>
                                ))}
                            </div>
                            <div className="flex justify-between text-[13px] text-[#5D7180]">
                                {trend.length > 0 &&
                                    tickIndexes.map((i, n) => (
                                        <span key={n}>
                                            {shortDate(
                                                i === trend.length - 1
                                                    ? trend[i].endDate
                                                    : trend[i].date,
                                            )}
                                        </span>
                                    ))}
                            </div>
                        </div>
                    </div>
                </DetailCard>

                <DetailCard
                    title="Hiring funnel"
                    subtitle={`How far applicants got · ${data.period} days`}
                    className="flex flex-[1_1_340px] flex-col"
                >
                    <div className="flex flex-1 flex-col gap-1.5 px-5 pt-4 pb-5">
                        {funnelRows.map(([label, n], i) => (
                            <div key={label}>
                                <div className="flex items-baseline justify-between text-[15px]">
                                    <span className="text-[#3E5466]">
                                        {label}
                                    </span>
                                    <b className="text-[17px] text-[#102A43]">
                                        {n}
                                    </b>
                                </div>
                                <div className="mt-1 h-3.5 rounded bg-[#EEF2F4]">
                                    <div
                                        className="h-full rounded"
                                        style={{
                                            width: `${pct(n, funnel.applied)}%`,
                                            background: FUNNEL_RAMP[i],
                                        }}
                                    />
                                </div>
                                <div className="h-5 pl-0.5 text-[13px] text-[#5D7180]">
                                    {i < funnelRows.length - 1
                                        ? `${pct(funnelRows[i + 1][1], n)}% move on`
                                        : ''}
                                </div>
                            </div>
                        ))}
                        <div className="mt-auto flex items-center justify-between border-t border-[#DBE3E5] pt-3">
                            <span className="text-[#3E5466]">
                                Applied → endorsed
                            </span>
                            <b className="font-serif text-[22px] text-[#102A43]">
                                {pct(funnel.endorsed, funnel.applied)}%
                            </b>
                        </div>
                    </div>
                </DetailCard>
            </div>

            <div className="flex flex-wrap items-start gap-5">
                <DetailCard
                    title="Review queue"
                    subtitle={`Oldest first · ${kpis.new_applications} waiting`}
                    more={{
                        label: 'All applications',
                        href: applications().url,
                    }}
                    className="flex-[2_1_560px]"
                >
                    <ul>
                        {data.queue.map((q) => {
                            const w = wait(q.submitted_at);

                            return (
                                <li
                                    key={q.id}
                                    className="flex min-h-[76px] flex-wrap items-center gap-3.5 border-b border-[#EEF2F4] px-5 py-2.5"
                                >
                                    <span
                                        aria-hidden="true"
                                        className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[#D9EEEB] font-bold text-[#1F6F66]"
                                    >
                                        {initials(q.name)}
                                    </span>
                                    <span className="min-w-0 flex-[1_1_200px]">
                                        <Link
                                            href={applicationPage(q.id)}
                                            className="text-[17px] font-semibold text-[#102A43]"
                                        >
                                            {q.name}
                                        </Link>
                                        <br />
                                        <span className="text-[15px] text-[#5D7180]">
                                            {q.job} · {q.place}
                                        </span>
                                    </span>
                                    <span
                                        className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-[3px] text-sm font-semibold whitespace-nowrap"
                                        style={{
                                            background: w.bg,
                                            color: w.ink,
                                        }}
                                    >
                                        <Clock
                                            className="size-3.5"
                                            strokeWidth={2.2}
                                            aria-hidden="true"
                                        />
                                        {w.label}
                                    </span>
                                    <Button
                                        asChild
                                        variant="secondary"
                                        size="lg"
                                    >
                                        <Link href={applicationPage(q.id)}>
                                            Review
                                            <ChevronRight
                                                className="size-4"
                                                strokeWidth={2}
                                                aria-hidden="true"
                                            />
                                        </Link>
                                    </Button>
                                </li>
                            );
                        })}
                        {data.queue.length === 0 && (
                            <li className="px-5 py-6 text-[15px] text-[#5D7180]">
                                Nothing waiting for review.
                            </li>
                        )}
                    </ul>
                </DetailCard>

                <DetailCard
                    title="Interviews"
                    subtitle="This week"
                    more={{ label: 'Schedule', href: schedule().url }}
                    className="flex-[1_1_320px]"
                >
                    <div
                        role="img"
                        aria-label={`Interviews per day this week: ${interviews.week.map((d) => `${new Date(`${d.date}T00:00:00`).toLocaleDateString('en-US', { weekday: 'short' })} ${d.count}`).join(', ')}`}
                        className="grid grid-cols-5 gap-1.5 px-5 pt-4 pb-1"
                    >
                        {interviews.week.map((d) => {
                            const isToday = d.date === todayIso;

                            return (
                                <div
                                    key={d.date}
                                    className="flex flex-col items-center gap-1"
                                >
                                    <span
                                        className={cn(
                                            'text-[13px]',
                                            isToday
                                                ? 'font-bold text-[#102A43]'
                                                : 'text-[#5D7180]',
                                        )}
                                    >
                                        {isToday
                                            ? 'Today'
                                            : new Date(
                                                  `${d.date}T00:00:00`,
                                              ).toLocaleDateString('en-US', {
                                                  weekday: 'short',
                                              })}
                                    </span>
                                    <span
                                        className="flex h-11 w-full items-center justify-center rounded-lg font-serif text-lg font-extrabold"
                                        style={{
                                            background:
                                                HEAT[Math.min(d.count, 3)],
                                            color:
                                                d.count >= 3
                                                    ? '#FFFFFF'
                                                    : '#102A43',
                                            boxShadow: isToday
                                                ? '0 0 0 2px #102A43'
                                                : 'none',
                                        }}
                                    >
                                        {d.count}
                                    </span>
                                </div>
                            );
                        })}
                    </div>
                    <h3 className="mx-5 mt-3.5 text-[15px] font-semibold text-[#3E5466]">
                        Today
                    </h3>
                    <ol className="px-5 pt-1 pb-3">
                        {interviews.today.map((iv, i) => (
                            <li
                                key={iv.id}
                                className="flex gap-3.5 border-b border-[#EEF2F4] py-3"
                            >
                                <span
                                    className="w-16 shrink-0 font-serif text-[17px] font-extrabold"
                                    style={{
                                        color: i === 0 ? '#1F6F66' : '#102A43',
                                    }}
                                >
                                    {clock(iv.scheduled_at)}
                                </span>
                                <span className="min-w-0 flex-1">
                                    <Link
                                        href={applicationPage(
                                            iv.application_id,
                                        )}
                                        className="text-base font-semibold text-[#102A43]"
                                    >
                                        {iv.name}
                                    </Link>
                                    <br />
                                    <span className="text-[15px] text-[#5D7180]">
                                        {iv.job} · {iv.mode}
                                    </span>
                                </span>
                            </li>
                        ))}
                        {interviews.today.length === 0 && (
                            <li className="py-3 text-[15px] text-[#5D7180]">
                                No interviews today.
                            </li>
                        )}
                    </ol>
                    {kpis.results_to_record > 0 && (
                        <div className="mx-5 mb-4 rounded-lg bg-[#FDF5E3] px-3.5 py-3 text-[15px] text-[#7A4E08]">
                            <b>
                                {plural(kpis.results_to_record, 'result')} to
                                record
                            </b>{' '}
                            {resultsNote() === 'From yesterday'
                                ? 'from yesterday'
                                : `since ${shortDate(kpis.oldest_result_at!)}`}
                            .
                        </div>
                    )}
                </DetailCard>
            </div>

            <div className="flex flex-wrap items-stretch gap-5">
                <DetailCard
                    title="Open jobs"
                    subtitle="Seats filled, new applications, closing date"
                    more={{ label: 'All jobs', href: jobs().url }}
                    className="flex-[2_1_560px]"
                >
                    <div className="grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-3 px-5 pt-4 pb-5">
                        {data.open_jobs.map((j) => {
                            const days = j.closing_date
                                ? daysUntil(j.closing_date)
                                : null;
                            const soon = days !== null && days <= 7;

                            return (
                                <Link
                                    key={j.id}
                                    href={jobs().url}
                                    className="flex items-center gap-3.5 rounded-[10px] border border-[#DBE3E5] p-3.5 text-[#17334B]"
                                >
                                    <span className="relative size-16 shrink-0">
                                        <svg
                                            width="64"
                                            height="64"
                                            viewBox="0 0 48 48"
                                            role="img"
                                            aria-label={`${j.filled} of ${j.seats} seats filled`}
                                        >
                                            <circle
                                                cx="24"
                                                cy="24"
                                                r="20"
                                                fill="none"
                                                stroke="#EEF2F4"
                                                strokeWidth="5"
                                            />
                                            <circle
                                                cx="24"
                                                cy="24"
                                                r="20"
                                                fill="none"
                                                stroke="#1A9A93"
                                                strokeWidth="5"
                                                strokeLinecap="round"
                                                strokeDasharray={`${((C * j.filled) / Math.max(1, j.seats)).toFixed(1)} ${C.toFixed(1)}`}
                                                transform="rotate(-90 24 24)"
                                            />
                                        </svg>
                                        <span className="absolute inset-0 flex items-center justify-center text-sm font-bold text-[#102A43]">
                                            {j.filled}/{j.seats}
                                        </span>
                                    </span>
                                    <span className="min-w-0 flex-1">
                                        <b className="block text-base font-semibold text-[#102A43]">
                                            {j.title}
                                        </b>
                                        <span className="text-sm text-[#5D7180]">
                                            {j.new} new · {j.place}
                                        </span>
                                        <br />
                                        <span
                                            className="mt-1 inline-flex rounded-md px-2 py-0.5 text-[13px] font-semibold"
                                            style={{
                                                background: soon
                                                    ? AMBER.bg
                                                    : GREY.bg,
                                                color: soon
                                                    ? AMBER.ink
                                                    : GREY.ink,
                                            }}
                                        >
                                            {j.closing_date === null
                                                ? 'No closing date'
                                                : soon
                                                  ? `Closes in ${plural(Math.max(0, days!), 'day')}`
                                                  : `Closes ${shortDate(j.closing_date)}`}
                                        </span>
                                    </span>
                                </Link>
                            );
                        })}
                        {data.open_jobs.length === 0 && (
                            <p className="text-[15px] text-[#5D7180]">
                                No open jobs.
                            </p>
                        )}
                    </div>
                </DetailCard>

                <DetailCard
                    title="Time to first review"
                    subtitle="Average per week · goal 2 days"
                    className="flex flex-[1_1_340px] flex-col"
                >
                    <div className="flex flex-1 flex-col gap-3.5 px-5 pt-4 pb-5">
                        <div className="flex items-baseline gap-2.5">
                            <b className="font-serif text-[40px] font-extrabold text-[#102A43]">
                                {current ?? '—'}
                            </b>
                            <span className="text-[17px] text-[#3E5466]">
                                days this week
                            </span>
                            {delta !== null && (
                                <span
                                    className="ml-auto rounded-md px-2.5 py-[3px] text-sm font-semibold"
                                    style={
                                        delta <= 0
                                            ? {
                                                  background: '#E2F3EA',
                                                  color: '#1F7A4D',
                                              }
                                            : {
                                                  background: '#FCEDEC',
                                                  color: '#C4373C',
                                              }
                                    }
                                >
                                    {delta <= 0 ? '−' : '+'}
                                    {Math.abs(delta)} vs 6 wks ago
                                </span>
                            )}
                        </div>
                        <div className="flex gap-2">
                            <div className="flex h-[140px] flex-col justify-between text-right text-[13px] text-[#5D7180]">
                                <span>{speedMax}</span>
                                <span>{speedMax / 2}</span>
                                <span>0</span>
                            </div>
                            <div className="flex flex-1 flex-col gap-1.5">
                                <div className="relative h-[140px] border-b border-[#C9D3D8]">
                                    <div
                                        className="absolute inset-x-0 border-t-2 border-dashed border-[#E5A32B]"
                                        style={{
                                            top: `${(1 - 2 / speedMax) * 100}%`,
                                        }}
                                    />
                                    <span
                                        className="absolute right-0 -translate-y-[120%] text-xs font-semibold text-[#7A4E08]"
                                        style={{
                                            top: `${(1 - 2 / speedMax) * 100}%`,
                                        }}
                                    >
                                        Goal 2
                                    </span>
                                    <div className="absolute inset-0 flex items-end justify-around gap-0.5">
                                        {speed.map((w, i) => (
                                            <span
                                                key={w.week_start}
                                                title={
                                                    w.days === null
                                                        ? 'No reviews'
                                                        : `${w.days} days`
                                                }
                                                className="w-6 rounded-t"
                                                style={{
                                                    height: `${Math.round(((w.days ?? 0) / speedMax) * 100)}%`,
                                                    background:
                                                        i === speed.length - 1
                                                            ? '#1A9A93'
                                                            : '#A9DDD8',
                                                }}
                                            />
                                        ))}
                                    </div>
                                </div>
                                <div className="flex justify-around text-[13px] text-[#5D7180]">
                                    {speed.map((w, i) => (
                                        <span
                                            key={w.week_start}
                                            className="w-8 text-center"
                                        >
                                            {i === speed.length - 1
                                                ? 'Now'
                                                : `W${i + 1}`}
                                        </span>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>
                </DetailCard>
            </div>

            {data.is_admin && team && rating && (
                <div className="flex flex-wrap items-stretch gap-5">
                    <DetailCard
                        title="Team this week"
                        subtitle={`Applications reviewed · ${team.used}${team.limit ? ` of ${team.limit}` : ''} seats used`}
                        more={{ label: 'Accounts', href: accounts().url }}
                        className="flex-[1_1_380px]"
                    >
                        <div className="flex flex-col gap-4 px-5 pt-4 pb-5">
                            {team.members.map((m) => (
                                <div
                                    key={m.id}
                                    className="grid grid-cols-[44px_minmax(110px,160px)_1fr_32px] items-center gap-3"
                                >
                                    <span
                                        aria-hidden="true"
                                        className="flex size-11 items-center justify-center rounded-full bg-[#E3E8F7] font-bold text-[#3B4A8F]"
                                    >
                                        {initials(m.name)}
                                    </span>
                                    <span>
                                        <b className="font-semibold">
                                            {m.name}
                                        </b>
                                        <br />
                                        <span className="text-[13px] text-[#5D7180]">
                                            {seen(m.last_login_at)}
                                        </span>
                                    </span>
                                    <span className="h-3.5 rounded bg-[#EEF2F4]">
                                        <span
                                            className="block h-full rounded bg-[#1A9A93]"
                                            style={{
                                                width: `${Math.round((m.reviewed / teamMax) * 100)}%`,
                                            }}
                                        />
                                    </span>
                                    <b className="text-right text-[17px]">
                                        {m.reviewed}
                                    </b>
                                </div>
                            ))}
                        </div>
                    </DetailCard>
                    <DetailCard
                        title="Agency rating"
                        subtitle="From applicants"
                        more={
                            rating.agency_slug
                                ? {
                                      label: 'Reviews',
                                      href: agencyPage(rating.agency_slug).url,
                                  }
                                : undefined
                        }
                        className="flex-[1_1_380px]"
                    >
                        <div className="flex flex-wrap items-center gap-6 px-5 pt-4 pb-5">
                            <div className="flex-none text-center">
                                <b className="block font-serif text-5xl leading-none font-extrabold text-[#102A43]">
                                    {rating.average ?? '—'}
                                </b>
                                <span
                                    role="img"
                                    aria-label={`${rating.average ?? 0} out of 5`}
                                    className="text-xl tracking-[1px]"
                                >
                                    <span className="text-[#F3B344]">
                                        {'★'.repeat(
                                            Math.round(rating.average ?? 0),
                                        )}
                                    </span>
                                    <span className="text-[#CBD5DA]">
                                        {'★'.repeat(
                                            5 - Math.round(rating.average ?? 0),
                                        )}
                                    </span>
                                </span>
                                <br />
                                <span className="text-sm text-[#5D7180]">
                                    {plural(rating.total, 'review')}
                                </span>
                            </div>
                            <div className="flex flex-[1_1_200px] flex-col gap-2">
                                {[5, 4, 3, 2, 1].map((stars) => {
                                    const n = rating.counts[stars] ?? 0;

                                    return (
                                        <div
                                            key={stars}
                                            className="grid grid-cols-[32px_1fr_20px] items-center gap-2.5 text-sm text-[#3E5466]"
                                        >
                                            <span>{stars}★</span>
                                            <span className="h-2.5 rounded bg-[#EEF2F4]">
                                                <span
                                                    className="block h-full rounded bg-[#F3B344]"
                                                    style={{
                                                        width: `${pct(n, rating.total)}%`,
                                                    }}
                                                />
                                            </span>
                                            <b className="text-right text-[#102A43]">
                                                {n}
                                            </b>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </DetailCard>
                </div>
            )}
        </DashboardPage>
    );
}
