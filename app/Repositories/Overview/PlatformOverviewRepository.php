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
use Illuminate\Support\Str;

/**
 * The numbers behind the agency and admin Overview.
 *
 * Every query runs through `visibleTo()`, the scope the Jobs and
 * Applications screens use, so the overview never disagrees with them.
 */
class PlatformOverviewRepository
{
    /** Stages in pipeline order; an application that reached one has passed every earlier one. */
    private const FUNNEL = [
        ApplicationStage::Reviewed,
        ApplicationStage::Shortlisted,
        ApplicationStage::ForInterview,
        ApplicationStage::Endorsed,
    ];

    private function now(): CarbonImmutable
    {
        return CarbonImmutable::now(config('app.timezone'));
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
            ->whereBetween('scheduled_at', [$now->startOfDay(), $now->endOfDay()]);

        $results = $this->interviews($user)
            ->where('status', InterviewStatus::Scheduled)
            ->where('scheduled_at', '<', $now->startOfDay());

        return [
            'new_applications' => (clone $pending)->count(),
            'oldest_submitted_at' => $this->iso((clone $pending)->min('submitted_at')),
            'interviews_today' => (clone $today)->count(),
            'next_interview_at' => $this->iso((clone $today)->where('scheduled_at', '>=', $now)->min('scheduled_at')),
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
            ->where('submitted_at', '>=', $start)
            ->selectRaw('DATE(submitted_at) AS day, COUNT(*) AS total')
            ->groupByRaw('DATE(submitted_at)')
            ->pluck('total', 'day');

        $endorsed = ApplicationStageHistory::query()
            ->whereIn('application_id', Application::query()->visibleTo($user)->select('applications.id'))
            ->where('to_stage', ApplicationStage::Endorsed)
            ->where('created_at', '>=', $start)
            ->toBase()
            ->selectRaw('DATE(created_at) AS day, COUNT(*) AS total')
            ->groupByRaw('DATE(created_at)')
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

        $applications = Application::query()->visibleTo($user)
            ->where('submitted_at', '>=', $start)
            ->with('stageHistory:id,application_id,to_stage')
            ->get(['id', 'stage']);

        $rank = array_flip(array_map(fn (ApplicationStage $stage): string => $stage->value, self::FUNNEL));
        $reached = array_fill(0, count(self::FUNNEL), 0);

        foreach ($applications as $application) {
            $furthest = -1;

            foreach ([$application->stage, ...$application->stageHistory->pluck('to_stage')] as $stage) {
                $furthest = max($furthest, $rank[$stage?->value] ?? -1);
            }

            for ($index = 0; $index <= $furthest; $index++) {
                $reached[$index]++;
            }
        }

        return [
            'applied' => $applications->count(),
            'reviewed' => $reached[0],
            'shortlisted' => $reached[1],
            'interviewed' => $reached[2],
            'endorsed' => $reached[3],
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
            ->whereBetween('scheduled_at', [$monday, $monday->addDays(4)->endOfDay()])
            ->selectRaw('DATE(scheduled_at) AS day, COUNT(*) AS total')
            ->groupByRaw('DATE(scheduled_at)')
            ->pluck('total', 'day');

        $week = [];

        for ($offset = 0; $offset < 5; $offset++) {
            $date = $monday->addDays($offset)->toDateString();
            $week[] = ['date' => $date, 'count' => (int) ($counts[$date] ?? 0)];
        }

        $today = array_values($this->interviews($user)
            ->whereNotIn('status', [InterviewStatus::Cancelled, InterviewStatus::Rescheduled])
            ->whereBetween('scheduled_at', [$now->startOfDay(), $now->endOfDay()])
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
     * Average days from submission to the first stage change, per week, oldest first.
     *
     * @return list<array{week_start: string, days: float|null}>
     */
    public function reviewSpeed(User $user, int $weeks): array
    {
        $firstWeek = $this->now()->startOfWeek()->subWeeks($weeks - 1);

        $firstMoves = ApplicationStageHistory::query()
            ->whereIn('application_id', Application::query()->visibleTo($user)->select('applications.id'))
            ->where('from_stage', ApplicationStage::Pending)
            ->where('created_at', '>=', $firstWeek)
            ->with('application:id,submitted_at')
            ->get(['id', 'application_id', 'created_at']);

        $buckets = array_fill(0, $weeks, []);

        foreach ($firstMoves as $move) {
            if ($move->application === null) {
                continue;
            }

            $index = (int) floor($firstWeek->diffInDays($move->created_at) / 7);
            $buckets[min($index, $weeks - 1)][] = $move->application->submitted_at->diffInHours($move->created_at) / 24;
        }

        $series = [];

        foreach ($buckets as $index => $values) {
            $series[] = [
                'week_start' => $firstWeek->addWeeks($index)->toDateString(),
                'days' => $values === [] ? null : round(array_sum($values) / count($values), 1),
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
            ->where('created_at', '>=', $this->now()->startOfWeek())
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
     * @return array{average: float|null, total: int, counts: array<int, int>, agency_slug: string|null}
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
            'agency_slug' => $user->agency?->slug,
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
