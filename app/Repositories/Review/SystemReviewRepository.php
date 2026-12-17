<?php

namespace App\Repositories\Review;

use App\Models\AgencyReview;
use App\Models\Scopes\VisibleReviewScope;
use App\Repositories\Site\Concerns\SearchesPublicText;
use App\Support\ReviewIndexFilters;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Query\Builder as QueryBuilder;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;

class SystemReviewRepository
{
    use SearchesPublicText;

    /** @return LengthAwarePaginator<int, AgencyReview> */
    public function paginate(ReviewIndexFilters $filters): LengthAwarePaginator
    {
        $query = $this->filtered($filters)
            ->select('agency_reviews.*')
            ->selectSub($this->agencyLive('count(*)'), 'agency_live_count')
            ->selectSub($this->agencyLive('coalesce(sum(live.rating), 0)'), 'agency_live_rating_sum')
            ->with([
                // The profile link follows the applicant directory: not suspended, and shown to agencies.
                'applicant' => fn ($applicant) => $applicant->select(['id', 'name', 'email', 'suspended_at'])
                    ->withExists(['applicantProfile as shows_profile' => fn (Builder $profile) => $profile->where('is_visible_to_agencies', true)]),
                'agency' => fn ($agency) => $agency->withTrashed()->select(['id', 'agency_name', 'headquarters_city']),
                'editedBy:id,name', 'hiddenBy:id,name',
            ]);

        match ($filters->sort) {
            'oldest' => $query->oldest('agency_reviews.created_at'),
            'highest' => $query->orderByDesc('agency_reviews.rating')->latest('agency_reviews.created_at'),
            'lowest' => $query->orderBy('agency_reviews.rating')->latest('agency_reviews.created_at'),
            default => $query->latest('agency_reviews.created_at'),
        };

        return $query->orderByDesc('agency_reviews.id')->paginate($filters->perPage, ['*'], 'page', $filters->page);
    }

    /** @return array{average: ?float, live: int, five_star_share: int, hidden: int} */
    public function kpis(): array
    {
        $live = AgencyReview::query()->toBase()
            ->selectRaw('count(*) as total, avg(rating) as average, sum(case when rating = 5 then 1 else 0 end) as five_star')
            ->first();
        $total = (int) ($live->total ?? 0);

        return [
            'average' => $total === 0 ? null : round((float) $live->average, 1),
            'live' => $total,
            'five_star_share' => $total === 0 ? 0 : (int) round(100 * (int) $live->five_star / $total),
            'hidden' => $this->console()->whereNotNull('hidden_at')->count(),
        ];
    }

    /** Any review, hidden or archived, locked for the change about to be made. */
    public function findForModeration(int $id): AgencyReview
    {
        return $this->console()->withTrashed()->with(['applicant', 'agency' => fn ($agency) => $agency->withTrashed()])
            ->lockForUpdate()->findOrFail($id);
    }

    /** @param array<string, mixed> $attributes */
    public function save(AgencyReview $review, array $attributes): void
    {
        $review->forceFill($attributes)->save();
    }

    public function archive(AgencyReview $review): void
    {
        $review->delete();
    }

    /** An applicant keeps one review per agency, so an archived one can't come back beside its replacement. */
    public function hasNewerReview(AgencyReview $review): bool
    {
        return $this->console()->where('agency_id', $review->agency_id)
            ->where('applicant_user_id', $review->applicant_user_id)->exists();
    }

    public function restore(AgencyReview $review): void
    {
        $review->restore();
    }

    /**
     * The row's agency's visible, non-archived reviews, for the hide/unhide before-and-after counts.
     *
     * @param  literal-string  $aggregate
     */
    private function agencyLive(string $aggregate): QueryBuilder
    {
        return DB::table('agency_reviews as live')->selectRaw($aggregate)
            ->whereColumn('live.agency_id', 'agency_reviews.agency_id')
            ->whereNull('live.hidden_at')->whereNull('live.deleted_at');
    }

    /**
     * Every review, hidden ones included.
     *
     * @return Builder<AgencyReview>
     */
    private function console(): Builder
    {
        return AgencyReview::query()->withoutGlobalScope(VisibleReviewScope::class);
    }

    /** @return Builder<AgencyReview> */
    private function filtered(ReviewIndexFilters $filters): Builder
    {
        $query = $this->console();

        match ($filters->status) {
            'live' => $query->whereNull('agency_reviews.hidden_at'),
            'hidden' => $query->whereNotNull('agency_reviews.hidden_at'),
            'edited' => $query->whereNotNull('agency_reviews.edited_at'),
            'archived' => $query->onlyTrashed(),
            default => null,
        };

        if ($filters->rating !== null) {
            $query->where('agency_reviews.rating', $filters->rating);
        }

        if ($filters->q !== null) {
            $pattern = $this->likePattern($filters->q);
            $query->where(function (Builder $search) use ($pattern): void {
                $search->orWhereHas('applicant', fn (Builder $user) => $user->where(function (Builder $user) use ($pattern): void {
                    $this->orWhereContains($user, 'users.name', $pattern);
                    $this->orWhereContains($user, 'users.email', $pattern);
                }));
                $search->orWhereHas('agency', fn ($agency) => $this->whereContains($agency->withTrashed(), 'agencies.agency_name', $pattern));
            });
        }

        return $query;
    }
}
