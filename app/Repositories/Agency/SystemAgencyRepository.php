<?php

namespace App\Repositories\Agency;

use App\Enums\Role;
use App\Models\Agency;
use App\Models\User;
use App\Repositories\Site\Concerns\SearchesPublicText;
use App\Support\AgencyIndexFilters;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Pagination\LengthAwarePaginator;

class SystemAgencyRepository
{
    use SearchesPublicText;

    /** @return LengthAwarePaginator<int, Agency> */
    public function paginate(AgencyIndexFilters $filters): LengthAwarePaginator
    {
        $query = $this->filtered($filters)->withCount([
            'staffUsers as seats_used' => fn ($users) => $users->role(Role::Agency->value),
            'jobPosts as posts_count' => fn ($posts) => $posts->notArchived(),
        ]);

        match ($filters->sort) {
            'newest' => $query->latest('agencies.created_at')->latest('agencies.id'),
            'staff' => $query->orderByDesc('seats_used')->orderBy('agencies.agency_name'),
            'posts' => $query->orderByDesc('posts_count')->orderBy('agencies.agency_name'),
            default => $query->orderBy('agencies.agency_name')->orderBy('agencies.id'),
        };

        $results = $query->paginate($filters->perPage, ['agencies.*'], 'page', $filters->page)->withQueryString();

        if ($results->currentPage() > $results->lastPage()) {
            $results = $query->paginate($filters->perPage, ['agencies.*'], 'page', $results->lastPage(), total: $results->total())
                ->withQueryString();
        }

        return $results;
    }

    /** @return array{total: int, verified: int, suspended: int, seatsUsed: int, seatsLimit: int} */
    public function kpis(): array
    {
        return [
            'total' => Agency::query()->count(),
            'verified' => Agency::query()->whereNotNull('verified_at')->count(),
            'suspended' => Agency::query()->whereNotNull('suspended_at')->count(),
            'seatsUsed' => User::query()->role(Role::Agency->value)->whereIn('agency_id', Agency::query()->select('id'))->count(),
            'seatsLimit' => (int) Agency::query()->sum('agency_user_limit'),
        ];
    }

    /** The stored logo path, archived agencies included; null when there is none. */
    public function logoPath(int $agencyId): ?string
    {
        return Agency::withTrashed()->whereKey($agencyId)->value('logo_path');
    }

    /** Includes archived agencies, locked for the rest of the transaction. */
    public function findForUpdate(int $agencyId): Agency
    {
        return Agency::withTrashed()->whereKey($agencyId)->lockForUpdate()->firstOrFail();
    }

    /**
     * @param  list<int>  $agencyIds
     * @return Collection<int, Agency>
     */
    public function lockCurrent(array $agencyIds): Collection
    {
        return Agency::query()->whereKey($agencyIds)->lockForUpdate()->get();
    }

    /** @return Builder<Agency> */
    private function filtered(AgencyIndexFilters $filters): Builder
    {
        $query = match ($filters->status) {
            'archived' => Agency::onlyTrashed(),
            'active' => Agency::query()->whereNull('agencies.suspended_at'),
            'suspended' => Agency::query()->whereNotNull('agencies.suspended_at'),
            default => Agency::query(),
        };

        if ($filters->pathway !== null) {
            $query->where('agencies.pathway', $filters->pathway);
        }

        if ($filters->q !== null) {
            $pattern = $this->likePattern($filters->q);
            $query->where(function (Builder $search) use ($pattern): void {
                $this->orWhereContains($search, 'agencies.agency_name', $pattern);
                $this->orWhereContains($search, 'agencies.slug', $pattern);
                $this->orWhereContains($search, 'agencies.dmw_license_number', $pattern);
                $this->orWhereContains($search, 'agencies.headquarters_city', $pattern);
            });
        }

        return $query;
    }
}
