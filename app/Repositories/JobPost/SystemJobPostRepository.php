<?php

namespace App\Repositories\JobPost;

use App\Models\Agency;
use App\Models\JobPost;
use App\Repositories\Site\Concerns\SearchesPublicText;
use App\Support\SystemJobPostIndexFilters;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Pagination\LengthAwarePaginator;

/** Job posts across every agency, for the superadmin console. */
class SystemJobPostRepository
{
    use SearchesPublicText;

    /** @return LengthAwarePaginator<int, JobPost> */
    public function paginate(SystemJobPostIndexFilters $filters): LengthAwarePaginator
    {
        $query = $this->filtered($filters)->with(['agency' => fn ($agency) => $agency->withTrashed()->select(['id', 'agency_name', 'pathway'])]);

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
