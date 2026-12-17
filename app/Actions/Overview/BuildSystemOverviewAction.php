<?php

namespace App\Actions\Overview;

use App\Enums\ApplicationStage;
use App\Enums\Availability;
use App\Enums\Pathway;
use App\Enums\Role;
use App\Models\Agency;
use App\Models\AgencyReview;
use App\Models\ApplicantProfile;
use App\Models\Application;
use App\Models\AuditLog;
use App\Models\JobPost;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Builds the superadmin "Platform overview": platform-wide counts, the
 * things only a superadmin can fix, a per-agency table and recent audit
 * entries. Every figure is counted across all agencies; the agency table
 * lists the busiest agencies and its footer totals every agency.
 */
class BuildSystemOverviewAction
{
    /**
     * @return array{
     *     agencies: array{total: int, active: int, suspended: int},
     *     users: array{total: int, active: int, suspended: int, roles: array<string, int>},
     *     job_posts: array{total: int, active: int, expired: int, closed: int, pathways: array<string, int>},
     *     applications: array{total: int, interview: int, hired: int, not_selected: int, withdrawn: int, stages: array<string, int>},
     *     attention: array{unverified_agencies: int, suspended_with_live_posts: int, suspended_example: ?string, expired_posts: int, suspended_users: int},
     *     agency_totals: array<string, int|float|null>,
     *     agency_rows: list<array<string, mixed>>,
     *     applicants: array{total: int, pathways: array<string, int>, availability: array<string, int>},
     *     recent: list<array<string, mixed>>
     * }
     */
    public function execute(): array
    {
        $status = JobPost::displayStatusExpression();
        $postStatuses = JobPost::query()->notArchived()
            ->selectRaw("{$status['sql']} as display_status, count(*) as total", $status['bindings'])
            ->groupBy('display_status')->pluck('total', 'display_status');
        $livePosts = fn ($query) => $query->notArchived()
            ->whereRaw("{$status['sql']} = 'active'", $status['bindings']);

        $stages = Application::query()->selectRaw('stage, count(*) as total')->groupBy('stage')->pluck('total', 'stage');
        $roles = DB::table('model_has_roles')->join('roles', 'roles.id', '=', 'model_has_roles.role_id')
            ->where('model_has_roles.model_type', (new User)->getMorphClass())
            ->selectRaw('roles.name, count(*) as total')->groupBy('roles.name')->pluck('total', 'name');
        $suspendedWithLivePosts = Agency::query()->whereNotNull('suspended_at')->whereHas('jobPosts', $livePosts);

        $agencies = Agency::query()
            ->withCount(['staffUsers', 'applications', 'reviews', 'jobPosts' => fn ($query) => $query->notArchived()])
            ->withCount(['jobPosts as active_posts_count' => $livePosts])
            ->withAvg('reviews', 'rating')
            ->orderBy('agency_name')
            ->get();

        return [
            'agencies' => [
                'total' => $agencies->count(),
                'active' => $agencies->whereNull('suspended_at')->count(),
                'suspended' => $agencies->whereNotNull('suspended_at')->count(),
            ],
            'users' => [
                'total' => User::query()->count(),
                'active' => User::query()->whereNull('suspended_at')->count(),
                'suspended' => User::query()->whereNotNull('suspended_at')->count(),
                'roles' => collect(Role::cases())->mapWithKeys(fn (Role $role): array => [$role->value => (int) ($roles[$role->value] ?? 0)])->all(),
            ],
            'job_posts' => [
                'total' => (int) $postStatuses->sum(),
                'active' => (int) ($postStatuses['active'] ?? 0),
                'expired' => (int) ($postStatuses['expired'] ?? 0),
                'closed' => (int) ($postStatuses['closed'] ?? 0),
                'pathways' => JobPost::query()->notArchived()->join('agencies', 'agencies.id', '=', 'job_posts.agency_id')
                    ->selectRaw('agencies.pathway, count(*) as total')->groupBy('agencies.pathway')->pluck('total', 'pathway')
                    ->map(fn ($total): int => (int) $total)->all(),
            ],
            'applications' => [
                'total' => (int) $stages->sum(),
                'interview' => (int) ($stages[ApplicationStage::ForInterview->value] ?? 0),
                'hired' => (int) ($stages[ApplicationStage::Endorsed->value] ?? 0),
                'not_selected' => (int) ($stages[ApplicationStage::NotSelected->value] ?? 0),
                'withdrawn' => (int) ($stages[ApplicationStage::Withdrawn->value] ?? 0),
                'stages' => collect(ApplicationStage::cases())
                    ->reject(fn (ApplicationStage $stage): bool => in_array($stage, [ApplicationStage::NotSelected, ApplicationStage::Withdrawn], true))
                    ->mapWithKeys(fn (ApplicationStage $stage): array => [$stage->value => (int) ($stages[$stage->value] ?? 0)])->all(),
            ],
            'attention' => [
                'unverified_agencies' => $agencies->whereNull('verified_at')->count(),
                'suspended_with_live_posts' => (clone $suspendedWithLivePosts)->count(),
                'suspended_example' => (clone $suspendedWithLivePosts)->value('agency_name'),
                'expired_posts' => (int) ($postStatuses['expired'] ?? 0),
                'suspended_users' => User::query()->whereNotNull('suspended_at')->count(),
            ],
            'agency_totals' => [
                'staff' => (int) $agencies->sum('staff_users_count'),
                'seats' => (int) $agencies->sum('agency_user_limit'),
                'active_posts' => (int) $agencies->sum('active_posts_count'),
                'posts' => (int) $agencies->sum('job_posts_count'),
                'applications' => (int) $agencies->sum('applications_count'),
                'rating' => ($average = AgencyReview::query()->avg('rating')) !== null ? round((float) $average, 1) : null,
                'reviews' => (int) $agencies->sum('reviews_count'),
            ],
            'agency_rows' => array_values($agencies->sortByDesc('applications_count')->take(8)->map(fn (Agency $agency): array => [
                'id' => $agency->id,
                'name' => $agency->agency_name,
                'city' => $agency->headquarters_city,
                'pathway' => $agency->pathway->value,
                'suspended' => $agency->suspended_at !== null,
                'staff' => $agency->staff_users_count,
                'seats' => $agency->agency_user_limit,
                'active_posts' => (int) $agency->getAttribute('active_posts_count'),
                'posts' => $agency->job_posts_count,
                'applications' => $agency->applications_count,
                'rating' => ($rating = $agency->getAttribute('reviews_avg_rating')) !== null ? round((float) $rating, 1) : null,
                'reviews' => $agency->reviews_count,
            ])->all()),
            'applicants' => $this->applicants(),
            'recent' => array_values(AuditLog::query()->with('actor:id,name')->latest('created_at')->latest('id')->limit(4)->get()
                ->map(fn (AuditLog $entry): array => [
                    'id' => $entry->id,
                    'action' => Str::headline(Str::afterLast($entry->action, '.')),
                    'subject' => Str::headline(class_basename($entry->subject_type)),
                    'subject_id' => $entry->subject_id,
                    'actor' => $entry->actor?->name,
                    'change' => $this->describeChange($entry->changes),
                    'created_at' => $entry->created_at->toIso8601String(),
                ])->all()),
        ];
    }

    /** @return array{total: int, pathways: array<string, int>, availability: array<string, int>} */
    private function applicants(): array
    {
        $profiles = ApplicantProfile::query()->get(['preferred_pathway', 'availability']);

        return [
            'total' => $profiles->count(),
            'pathways' => [
                ...collect(Pathway::cases())->mapWithKeys(fn (Pathway $pathway): array => [
                    $pathway->value => $profiles->where('preferred_pathway', $pathway)->count(),
                ])->all(),
                'none' => $profiles->whereNull('preferred_pathway')->count(),
            ],
            'availability' => [
                ...collect(Availability::cases())->mapWithKeys(fn (Availability $availability): array => [
                    $availability->value => $profiles->where('availability', $availability)->count(),
                ])->all(),
                'none' => $profiles->whereNull('availability')->count(),
            ],
        ];
    }

    /** @param array<string, mixed>|null $changes */
    private function describeChange(?array $changes): ?string
    {
        if (isset($changes['from'], $changes['to']) && is_scalar($changes['from']) && is_scalar($changes['to'])) {
            return Str::headline((string) $changes['from']).' → '.Str::headline((string) $changes['to']);
        }

        return null;
    }
}
