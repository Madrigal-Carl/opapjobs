<?php

namespace App\Repositories\Overview;

use App\Enums\ApplicationStage;
use App\Enums\InterviewStatus;
use App\Models\AgencyReview;
use App\Models\Application;
use App\Models\ApplicationInterview;
use App\Models\ApplicationStageHistory;
use App\Models\JobPost;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * The numbers behind the agency and admin Overview.
 *
 * Every query runs through `visibleTo()`, the scope the Jobs and
 * Applications screens use, so the overview never disagrees with them.
 */
class PlatformOverviewRepository
{
    private function now(): CarbonImmutable
    {
        return CarbonImmutable::now(config('app.local_timezone'));
    }

    /** @return Builder<ApplicationInterview> */
    private function interviews(User $user): Builder
    {
        return ApplicationInterview::query()
            ->whereIn('application_id', Application::query()->visibleTo($user)->select('applications.id'));
    }

    /**
     * @return array{new_applications: int, oldest_submitted_at: string|null, interviews_today: int, next_interview_at: string|null, results_to_record: int, oldest_result_at: string|null, closing_soon: int}
     */
    public function kpis(User $user): array
    {
        $now = $this->now();
        $pending = Application::query()->visibleTo($user)->where('stage', ApplicationStage::Pending);

        $today = $this->interviews($user)
            ->where('status', InterviewStatus::Scheduled)
            ->whereBetween('scheduled_at', [$now->startOfDay()->utc(), $now->endOfDay()->utc()]);

        $results = $this->interviews($user)
            ->where('status', InterviewStatus::Scheduled)
            ->where('scheduled_at', '<', $now->startOfDay()->utc());

        return [
            'new_applications' => (clone $pending)->count(),
            'oldest_submitted_at' => $this->iso((clone $pending)->min('submitted_at')),
            'interviews_today' => (clone $today)->count(),
            'next_interview_at' => $this->iso((clone $today)->where('scheduled_at', '>=', $now->utc())->min('scheduled_at')),
            'results_to_record' => (clone $results)->count(),
            'oldest_result_at' => $this->iso((clone $results)->min('scheduled_at')),
            'closing_soon' => JobPost::query()->visibleTo($user)->active()
                ->whereNotNull('closing_date')
                ->where('closing_date', '<=', $now->addDays(7)->toDateString())
                ->count(),
        ];
    }

    /**
     * Applications and endorsements for every day of the period, oldest first.
     *
     * @return list<array{date: string, applications: int, endorsed: int}>
     */
    public function trend(User $user, int $days): array
    {
        $start = $this->now()->subDays($days - 1)->startOfDay();

        $applications = Application::query()->visibleTo($user)->toBase()
            ->where('submitted_at', '>=', $start->utc())
            ->selectRaw("DATE(submitted_at AT TIME ZONE 'UTC' AT TIME ZONE ?) AS day, COUNT(*) AS total", [config('app.local_timezone')])
            ->groupBy('day')
            ->pluck('total', 'day');

        $endorsed = ApplicationStageHistory::query()
            ->whereIn('application_id', Application::query()->visibleTo($user)->select('applications.id'))
            ->where('to_stage', ApplicationStage::Endorsed)
            ->where('created_at', '>=', $start->utc())
            ->toBase()
            ->selectRaw("DATE(created_at AT TIME ZONE 'UTC' AT TIME ZONE ?) AS day, COUNT(*) AS total", [config('app.local_timezone')])
            ->groupBy('day')
            ->pluck('total', 'day');

        $series = [];

        for ($day = $start; $series === [] || count($series) < $days; $day = $day->addDay()) {
            $key = $day->toDateString();
            $series[] = [
                'date' => $key,
                'applications' => (int) ($applications[$key] ?? 0),
                'endorsed' => (int) ($endorsed[$key] ?? 0),
            ];
        }

        return $series;
    }

    /**
     * How far the period's applications got. Rejected applications count
     * up to the furthest stage their history shows.
     *
     * @return array{applied: int, reviewed: int, shortlisted: int, interviewed: int, endorsed: int}
     */
    public function funnel(User $user, int $days): array
    {
        $start = $this->now()->subDays($days - 1)->startOfDay();

        // Each application's furthest stage: its current one or any its history shows.
        $rank = 'CASE %s WHEN \'reviewed\' THEN 1 WHEN \'shortlisted\' THEN 2 WHEN \'for_interview\' THEN 3 WHEN \'endorsed\' THEN 4 ELSE 0 END';
        $furthest = Application::query()->visibleTo($user)
            ->where('submitted_at', '>=', $start->utc())
            ->selectRaw('GREATEST('.sprintf($rank, 'applications.stage').', (SELECT MAX('.sprintf($rank, 'history.to_stage').') FROM application_stage_history AS history WHERE history.application_id = applications.id)) AS furthest');

        $reached = DB::query()->fromSub($furthest, 'reached')
            ->selectRaw('furthest, COUNT(*) AS total')
            ->groupBy('furthest')
            ->pluck('total', 'furthest');
        $atLeast = fn (int $rank): int => (int) $reached->filter(fn (mixed $total, int $furthest): bool => $furthest >= $rank)->sum();

        return [
            'applied' => $atLeast(0),
            'reviewed' => $atLeast(1),
            'shortlisted' => $atLeast(2),
            'interviewed' => $atLeast(3),
            'endorsed' => $atLeast(4),
        ];
    }

    /**
     * The oldest pending applications, the ones to review first.
     *
     * @return list<array{id: int, name: string, job: string, place: string, submitted_at: string}>
     */
    public function reviewQueue(User $user, int $limit): array
    {
        return array_values(Application::query()->visibleTo($user)
            ->where('stage', ApplicationStage::Pending)
            ->with(['applicant:id,name', 'jobPost:id,job_title,work_location'])
            ->orderBy('submitted_at')
            ->limit($limit)
            ->get()
            ->map(fn (Application $application): array => [
                'id' => $application->id,
                'name' => (string) $application->applicant?->name,
                'job' => $this->shortTitle($application->jobPost),
                'place' => $this->city($application->jobPost),
                'submitted_at' => $application->submitted_at->toIso8601String(),
            ])
            ->all());
    }

    /**
     * Interviews per weekday (Mon–Fri) this week, plus today's list.
     *
     * @return array{week: list<array{date: string, count: int}>, today: list<array{id: int, application_id: int, scheduled_at: string, name: string, job: string, mode: string}>}
     */
    public function interviewWeek(User $user): array
    {
        $now = $this->now();
        $monday = $now->startOfWeek();

        $counts = $this->interviews($user)->toBase()
            ->whereNotIn('status', [InterviewStatus::Cancelled->value, InterviewStatus::Rescheduled->value])
            ->whereBetween('scheduled_at', [$monday->utc(), $monday->addDays(4)->endOfDay()->utc()])
            ->selectRaw("DATE(scheduled_at AT TIME ZONE 'UTC' AT TIME ZONE ?) AS day, COUNT(*) AS total", [config('app.local_timezone')])
            ->groupBy('day')
            ->pluck('total', 'day');

        $week = [];

        for ($offset = 0; $offset < 5; $offset++) {
            $date = $monday->addDays($offset)->toDateString();
            $week[] = ['date' => $date, 'count' => (int) ($counts[$date] ?? 0)];
        }

        $today = array_values($this->interviews($user)
            ->whereNotIn('status', [InterviewStatus::Cancelled, InterviewStatus::Rescheduled])
            ->whereBetween('scheduled_at', [$now->startOfDay()->utc(), $now->endOfDay()->utc()])
            ->with(['application:id,applicant_user_id,job_post_id', 'application.applicant:id,name', 'application.jobPost:id,job_title'])
            ->orderBy('scheduled_at')
            ->get()
            ->map(fn (ApplicationInterview $interview): array => [
                'id' => $interview->id,
                'application_id' => $interview->application_id,
                'scheduled_at' => $interview->scheduled_at->toIso8601String(),
                'name' => (string) $interview->application?->applicant?->name,
                'job' => $this->shortTitle($interview->application?->jobPost),
                'mode' => $interview->mode->label(),
            ])
            ->all());

        return ['week' => $week, 'today' => $today];
    }

    /**
     * Open job posts closing soonest, with seats filled (endorsed) and new (pending) applications.
     *
     * @return list<array{id: int, title: string, place: string, filled: int, seats: int, new: int, closing_date: string|null}>
     */
    public function openJobs(User $user, int $limit): array
    {
        return array_values(JobPost::query()->visibleTo($user)->active()
            ->withCount([
                'applications as filled' => fn (Builder $query) => $query->where('stage', ApplicationStage::Endorsed),
                'applications as new' => fn (Builder $query) => $query->where('stage', ApplicationStage::Pending),
            ])
            ->orderByRaw('closing_date IS NULL')
            ->orderBy('closing_date')
            ->orderByDesc('created_at')
            ->limit($limit)
            ->get()
            ->map(fn (JobPost $post): array => [
                'id' => $post->id,
                'title' => $this->shortTitle($post),
                'place' => $this->city($post),
                'filled' => (int) $post->getAttribute('filled'),
                'seats' => (int) $post->vacant_positions,
                'new' => (int) $post->getAttribute('new'),
                'closing_date' => $post->closing_date?->toDateString(),
            ])
            ->all());
    }

    /**
     * Average days from submission to the agency's first stage change, per week, oldest first.
     *
     * @return list<array{week_start: string, days: float|null}>
     */
    public function reviewSpeed(User $user, int $weeks): array
    {
        $firstWeek = $this->now()->startOfWeek()->subWeeks($weeks - 1);

        $averages = ApplicationStageHistory::query()->toBase()
            ->join('applications', 'applications.id', '=', 'application_stage_history.application_id')
            ->whereIn('application_id', Application::query()->visibleTo($user)->select('applications.id'))
            ->where('from_stage', ApplicationStage::Pending->value)
            ->where('to_stage', '!=', ApplicationStage::Withdrawn->value)
            ->where('application_stage_history.created_at', '>=', $firstWeek->utc())
            ->selectRaw('FLOOR(EXTRACT(EPOCH FROM application_stage_history.created_at - ?::timestamp) / 604800)::int AS week', [$firstWeek->utc()])
            ->selectRaw('AVG(EXTRACT(EPOCH FROM application_stage_history.created_at - applications.submitted_at)) / 86400 AS days')
            ->groupBy('week')
            ->pluck('days', 'week');

        $series = [];

        for ($index = 0; $index < $weeks; $index++) {
            $series[] = [
                'week_start' => $firstWeek->addWeeks($index)->toDateString(),
                'days' => isset($averages[$index]) ? round((float) $averages[$index], 1) : null,
            ];
        }

        return $series;
    }

    /**
     * Agency staff and how many stage changes each made this week.
     *
     * @return array{members: list<array{id: int, name: string, last_login_at: string|null, reviewed: int}>, used: int, limit: int|null}
     */
    public function team(User $user): array
    {
        $agency = $user->agency;
        $members = $agency?->staffUsers()->get(['id', 'name', 'last_login_at']) ?? collect();

        $counts = ApplicationStageHistory::query()->toBase()
            ->whereIn('changed_by_user_id', $members->pluck('id'))
            ->where('created_at', '>=', $this->now()->startOfWeek()->utc())
            ->selectRaw('changed_by_user_id, COUNT(*) AS total')
            ->groupBy('changed_by_user_id')
            ->pluck('total', 'changed_by_user_id');

        return [
            'members' => array_values($members
                ->map(fn (User $member): array => [
                    'id' => $member->id,
                    'name' => $member->name,
                    'last_login_at' => $member->last_login_at?->toIso8601String(),
                    'reviewed' => (int) ($counts[$member->id] ?? 0),
                ])
                ->sortByDesc('reviewed')
                ->values()
                ->all()),
            'used' => $members->count(),
            'limit' => $agency?->agency_user_limit,
        ];
    }

    /**
     * @return array{average: float|null, total: int, counts: array<int, int>}
     */
    public function rating(User $user): array
    {
        $rows = AgencyReview::query()->toBase()
            ->where('agency_id', $user->agency_id)
            ->selectRaw('rating, COUNT(*) AS total')
            ->groupBy('rating')
            ->pluck('total', 'rating');

        $counts = [];

        foreach ([5, 4, 3, 2, 1] as $stars) {
            $counts[$stars] = (int) ($rows[$stars] ?? 0);
        }

        $total = array_sum($counts);
        $sum = array_sum(array_map(fn (int $stars, int $count): int => $stars * $count, array_keys($counts), $counts));

        return [
            'average' => $total > 0 ? round($sum / $total, 1) : null,
            'total' => $total,
            'counts' => $counts,
        ];
    }

    private function iso(mixed $value): ?string
    {
        return $value === null ? null : CarbonImmutable::parse($value)->toIso8601String();
    }

    /** "Electrician — Riyadh, Saudi Arabia" reads as "Electrician". */
    private function shortTitle(?JobPost $post): string
    {
        return trim(Str::before((string) $post?->job_title, ' — '));
    }

    private function city(?JobPost $post): string
    {
        return trim(Str::before((string) $post?->work_location, ','));
    }
}
