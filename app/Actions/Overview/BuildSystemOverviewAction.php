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
use Illuminate\Support\Facades\Cache;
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
        // The counts scan whole tables, so they refresh every five minutes; the parts people act on stay live.
        $counts = Cache::remember('overview.system.'.now(config('app.local_timezone'))->toDateString(), now()->addMinutes(5), fn (): array => $this->counts());
        $suspendedWithLivePosts = Agency::query()->whereNotNull('suspended_at')->whereHas('jobPosts', fn ($query) => $query->active());

        return [
            ...$counts,
            'attention' => [
                'unverified_agencies' => Agency::query()->licenceNotVerified()->count(),
                'suspended_with_live_posts' => (clone $suspendedWithLivePosts)->count(),
                'suspended_example' => (clone $suspendedWithLivePosts)->value('agency_name'),
                'expired_posts' => JobPost::query()->expired()->count(),
                'suspended_users' => User::query()->whereNotNull('suspended_at')->count(),
            ],
            'recent' => array_values(AuditLog::query()->changesOnly()->with('actor:id,name')->latest('created_at')->latest('id')->limit(4)->get()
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

    /**
     * @return array{
     *     agencies: array{total: int, active: int, suspended: int},
     *     users: array{total: int, active: int, suspended: int, roles: array<string, int>},
     *     job_posts: array{total: int, active: int, expired: int, closed: int, pathways: array<string, int>},
     *     applications: array{total: int, interview: int, hired: int, not_selected: int, withdrawn: int, stages: array<string, int>},
     *     agency_totals: array<string, int|float|null>,
     *     agency_rows: list<array<string, mixed>>,
     *     applicants: array{total: int, pathways: array<string, int>, availability: array<string, int>}
     * }
     */
    private function counts(): array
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

        $agencies = Agency::query()->toBase()
            ->selectRaw('COUNT(*) AS total, COUNT(suspended_at) AS suspended, COALESCE(SUM(agency_user_limit), 0) AS seats')
            ->first();
        $listedAgencies = Agency::query()->select('id');
        $busiest = Agency::query()
            ->withCount(['staffUsers', 'applications', 'reviews', 'jobPosts' => fn ($query) => $query->notArchived()])
            ->withCount(['jobPosts as active_posts_count' => $livePosts])
            ->withAvg('reviews', 'rating')
            ->orderByDesc('applications_count')->orderBy('agency_name')
            ->limit(8)->get();

        return [
            'agencies' => [
                'total' => (int) $agencies->total,
                'active' => $agencies->total - $agencies->suspended,
                'suspended' => (int) $agencies->suspended,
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
            'agency_totals' => [
                'staff' => User::query()->whereIn('agency_id', $listedAgencies)->count(),
                'seats' => (int) $agencies->seats,
                'active_posts' => JobPost::query()->active()->whereIn('agency_id', $listedAgencies)->count(),
                'posts' => JobPost::query()->notArchived()->whereIn('agency_id', $listedAgencies)->count(),
                'applications' => Application::query()->whereHas('jobPost', fn ($query) => $query->whereIn('agency_id', $listedAgencies))->count(),
                'rating' => ($average = AgencyReview::query()->avg('rating')) !== null ? round((float) $average, 1) : null,
                'reviews' => AgencyReview::query()->whereIn('agency_id', $listedAgencies)->count(),
            ],
            'agency_rows' => array_values($busiest->map(fn (Agency $agency): array => [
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
        ];
    }

    /** @return array{total: int, pathways: array<string, int>, availability: array<string, int>} */
    private function applicants(): array
    {
        $pathways = ApplicantProfile::query()->toBase()
            ->selectRaw("COALESCE(preferred_pathway, 'none') AS value, COUNT(*) AS total")->groupBy('value')->pluck('total', 'value');
        $availability = ApplicantProfile::query()->toBase()
            ->selectRaw("COALESCE(availability, 'none') AS value, COUNT(*) AS total")->groupBy('value')->pluck('total', 'value');

        return [
            'total' => (int) $pathways->sum(),
            'pathways' => collect([...array_column(Pathway::cases(), 'value'), 'none'])
                ->mapWithKeys(fn (string $value): array => [$value => (int) ($pathways[$value] ?? 0)])->all(),
            'availability' => collect([...array_column(Availability::cases(), 'value'), 'none'])
                ->mapWithKeys(fn (string $value): array => [$value => (int) ($availability[$value] ?? 0)])->all(),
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
