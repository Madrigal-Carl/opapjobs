<?php

namespace App\Repositories\JobPost;

use App\Models\Agency;
use App\Models\Application;
use App\Models\AuditLog;
use App\Models\JobPost;
use App\Models\JobPostLanguage;
use App\Repositories\Site\Concerns\SearchesPublicText;
use App\Support\SystemJobPostIndexFilters;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Pagination\LengthAwarePaginator;

/** Job posts across every agency, for the superadmin console. */
class SystemJobPostRepository
{
    use SearchesPublicText;

    /** @return LengthAwarePaginator<int, JobPost> */
    public function paginate(SystemJobPostIndexFilters $filters): LengthAwarePaginator
    {
        $query = $this->filtered($filters)->withCount('applications')
            ->with(['agency' => fn ($agency) => $agency->withTrashed()->select(['id', 'agency_name', 'pathway'])]);

        match ($filters->sort) {
            'oldest' => $query->oldest('job_posts.created_at'),
            'closing' => $query->orderByRaw('CASE WHEN job_posts.closing_date IS NULL THEN 1 ELSE 0 END')->orderBy('job_posts.closing_date'),
            'title' => $query->orderBy('job_posts.job_title'),
            default => $query->latest('job_posts.created_at'),
        };

        return $query->orderByDesc('job_posts.id')->paginate($filters->perPage, ['job_posts.*'], 'page', $filters->page);
    }

    /** @return array{total: int, active: int, expired: int, closed: int, archived: int} */
    public function kpis(): array
    {
        $status = JobPost::displayStatusExpression();
        $counts = JobPost::query()
            ->selectRaw("({$status['sql']}) as display_status, count(*) as total", $status['bindings'])
            ->groupBy('display_status')
            ->pluck('total', 'display_status');

        return [
            'total' => (int) $counts->sum(),
            'active' => (int) ($counts['active'] ?? 0),
            'expired' => (int) ($counts['expired'] ?? 0),
            'closed' => (int) ($counts['closed'] ?? 0),
            'archived' => (int) ($counts['archived'] ?? 0),
        ];
    }

    /** @return list<array{id: int, name: string}> */
    public function agencyOptions(): array
    {
        return array_values(Agency::query()->orderBy('agency_name')->get(['id', 'agency_name'])
            ->map(fn (Agency $agency): array => ['id' => $agency->id, 'name' => $agency->agency_name])->all());
    }

    public function find(int $id, bool $lock = false): JobPost
    {
        $query = JobPost::query()->with(['agency' => fn ($agency) => $agency->withTrashed()]);

        return ($lock ? $query->lockForUpdate() : $query)->findOrFail($id);
    }

    /** @return Collection<int, Agency> */
    public function activeAgencies(): Collection
    {
        return Agency::query()->whereNull('suspended_at')->orderBy('agency_name')->get();
    }

    public function findActiveAgency(int $id): Agency
    {
        return Agency::query()->whereNull('suspended_at')->findOrFail($id);
    }

    /** @return array<string, mixed> */
    public function details(int $id): array
    {
        $post = $this->find($id)->load(['languages', 'poster', 'subcategory.category']);
        $applications = Application::query()->where('job_post_id', $post->id);

        return [
            ...$post->only([
                'id', 'job_title', 'work_location', 'job_order_number', 'salary_currency', 'monthly_salary_min',
                'monthly_salary_max', 'vacant_positions', 'job_description', 'other_requirements', 'application_instructions',
                'contact_person_name', 'contact_email', 'contact_phone', 'min_experience_years', 'max_experience_years',
                'is_urgent', 'job_subcategory_id',
            ]),
            'recruitment_type' => $post->recruitment_type->value,
            'contract_type' => $post->contract_type->value,
            'education_level' => $post->education_level->value,
            'gender_requirement' => $post->gender_requirement->value,
            'status' => $post->status->value,
            'display_status' => $post->display_status->value,
            'closing_date' => $post->closing_date?->toDateString(),
            'created_at' => $post->created_at?->toISOString(),
            'updated_at' => $post->updated_at?->toISOString(),
            'languages' => $post->languages->map(fn (JobPostLanguage $language): array => [
                'language' => $language->language->value, 'proficiency' => $language->proficiency->value,
            ])->all(),
            'category' => $post->subcategory === null ? null
                : $post->subcategory->category?->category_name.' · '.$post->subcategory->subcategory_name,
            'poster' => $post->poster === null ? null : ['id' => $post->poster->id, 'name' => $post->poster->name, 'email' => $post->poster->email],
            'agency' => [
                'id' => $post->agency->id, 'name' => $post->agency->agency_name, 'pathway' => $post->agency->pathway->value,
                'headquarters_city' => $post->agency->headquarters_city, 'suspended' => $post->agency->suspended_at !== null,
            ],
            'archived_applications' => (clone $applications)->whereNotNull('applicant_archived_at')->count(),
            'stage_counts' => (clone $applications)
                ->selectRaw('stage, count(*) as total')->groupBy('stage')->pluck('total', 'stage')
                ->map(fn ($total): int => (int) $total)->all(),
            'recent_applications' => (clone $applications)->whereNull('applicant_archived_at')->with('applicant:id,name,email')
                ->latest('submitted_at')->latest('id')->limit(5)->get()
                ->map(fn (Application $application): array => [
                    'id' => $application->id, 'applicant_user_id' => $application->applicant_user_id,
                    'applicant_name' => $application->applicant?->name, 'applicant_email' => $application->applicant?->email,
                    'availability' => $application->availability?->value, 'stage' => $application->stage->value, 'submitted_at' => $application->submitted_at->toISOString(),
                ])->all(),
            'audit' => AuditLog::query()->where('subject_type', JobPost::class)->where('subject_id', $post->id)
                ->with('actor:id,name')->latest('created_at')->latest('id')->limit(10)->get()
                ->map(fn (AuditLog $entry): array => [
                    'id' => $entry->id, 'action' => $entry->action, 'actor_name' => $entry->actor?->name,
                    'created_at' => $entry->created_at->toISOString(),
                ])->all(),
        ];
    }

    /** @return Builder<JobPost> */
    private function filtered(SystemJobPostIndexFilters $filters): Builder
    {
        $query = JobPost::query();

        if ($filters->status !== 'all') {
            $status = JobPost::displayStatusExpression();
            $query->whereRaw("({$status['sql']}) = ?", [...$status['bindings'], $filters->status]);
        }

        if ($filters->agency !== null) {
            $query->where('job_posts.agency_id', $filters->agency);
        }

        if ($filters->pathway !== null) {
            $query->whereHas('agency', fn (Builder $agency) => $agency->withTrashed()->where('pathway', $filters->pathway));
        }

        if ($filters->q !== null) {
            $pattern = $this->likePattern($filters->q);
            $query->where(function (Builder $search) use ($pattern): void {
                $this->orWhereContains($search, 'job_posts.job_title', $pattern);
                $this->orWhereContains($search, 'job_posts.job_order_number', $pattern);
                $search->orWhereHas('agency', fn (Builder $agency) => $this->whereContains($agency->withTrashed(), 'agencies.agency_name', $pattern));
            });
        }

        return $query;
    }
}
