<?php

namespace App\Actions\Overview;

use App\Enums\Permission;
use App\Models\User;
use App\Repositories\Overview\PlatformOverviewRepository;
use Illuminate\Support\Str;

/**
 * Assembles the agency/admin Overview payload in one place so the
 * controller stays a thin render and the shape is documented once.
 */
class BuildPlatformOverviewAction
{
    public const PERIODS = [7, 30, 90];

    public const DEFAULT_PERIOD = 90;

    public function __construct(private PlatformOverviewRepository $repository) {}

    /**
     * @return array<string, mixed>
     */
    public function execute(User $user, int $period): array
    {
        $period = in_array($period, self::PERIODS, true) ? $period : self::DEFAULT_PERIOD;
        $isAdmin = $user->can(Permission::ViewPlatformOverview->value);

        return [
            'is_admin' => $isAdmin,
            'first_name' => Str::before($user->name, ' '),
            'period' => $period,
            'kpis' => $this->repository->kpis($user),
            'trend' => $this->repository->trend($user, $period),
            'funnel' => $this->repository->funnel($user, $period),
            'queue' => $this->repository->reviewQueue($user, 5),
            'interviews' => $this->repository->interviewWeek($user),
            'open_jobs' => $this->repository->openJobs($user, 4),
            'review_speed' => $this->repository->reviewSpeed($user, 6),
            'team' => $isAdmin ? $this->repository->team($user) : null,
            'rating' => $isAdmin ? $this->repository->rating($user) : null,
        ];
    }
}
