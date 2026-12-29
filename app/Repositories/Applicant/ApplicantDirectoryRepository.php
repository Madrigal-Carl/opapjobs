<?php

namespace App\Repositories\Applicant;

use App\Enums\Availability;
use App\Enums\Role;
use App\Models\ApplicantProfile;
use App\Models\SavedApplicant;
use App\Models\User;
use App\Repositories\Site\Concerns\SearchesPublicText;
use App\Support\ApplicantIndexFilters;
use App\Support\ExperienceSpan;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Pagination\LengthAwarePaginator;

/** Applicant accounts that agency staff may browse: not archived or suspended, and visible to agencies. */
class ApplicantDirectoryRepository
{
    use SearchesPublicText;

    /** @return LengthAwarePaginator<int, User> */
    public function paginate(int $viewerId, ApplicantIndexFilters $filters): LengthAwarePaginator
    {
        $query = $this->filtered($filters)
            ->with([
                'applicantProfile',
                'skills' => fn ($skills) => $skills->orderBy('sort_order')->orderBy('id'),
            ])
            ->withExists(['savedByStaff as is_saved' => fn (Builder $saved) => $saved->where('staff_user_id', $viewerId)]);

        $this->order($query, $filters->sort, $viewerId);

        $results = $query->paginate($filters->perPage, ['users.*'], 'page', $filters->page)->withQueryString();

        if ($results->currentPage() > $results->lastPage()) {
            $results = $query->paginate($filters->perPage, ['users.*'], 'page', $results->lastPage(), total: $results->total())
                ->withQueryString();
        }

        return $results;
    }

    /** @return array{profiles: int, available_now: int, landbased: int, seabased: int, saved: int} */
    public function kpis(int $viewerId): array
    {
        $where = fn (string $column, string $value): int => $this->visible()
            ->whereHas('applicantProfile', fn (Builder $profile) => $profile->where($column, $value))->count();

        return [
            'profiles' => $this->visible()->count(),
            'available_now' => $where('availability', Availability::Immediately->value),
            'landbased' => $where('preferred_pathway', 'landbased'),
            'seabased' => $where('preferred_pathway', 'seabased'),
            'saved' => $this->visible()->whereHas('savedByStaff', fn (Builder $saved) => $saved->where('staff_user_id', $viewerId))->count(),
        ];
    }

    public function isVisible(int $userId): bool
    {
        return $this->visible()->whereKey($userId)->exists();
    }

    /** The profile sections staff may read. Uploaded files are never loaded. */
    public function profile(int $userId): ?User
    {
        $user = $this->visible()
            ->select(['users.id', 'users.name', 'users.email', 'users.updated_at'])
            ->with([
                'applicantProfile',
                'experiences' => fn ($query) => $query->orderBy('sort_order')->orderBy('id'),
                'education' => fn ($query) => $query->orderBy('sort_order')->orderBy('id'),
                'certifications' => fn ($query) => $query->orderBy('sort_order')->orderBy('id'),
                'skills' => fn ($query) => $query->orderBy('sort_order')->orderBy('id'),
            ])
            ->whereKey($userId)
            ->first();

        return $user?->setRelation('documents', new Collection);
    }

    /**
     * The applicants either side of this one in the default (most experience) order.
     *
     * @return array{previous: int|null, next: int|null}
     */
    public function neighbourIds(int $viewerId, int $userId, ApplicantIndexFilters $filters): array
    {
        // shortcut: reads every matching id (a few bytes each); switch to a window function past ~50k applicants.
        $ids = array_values(array_map('intval', $this->order($this->filtered($filters), $filters->sort, $viewerId)->pluck('users.id')->all()));
        $index = array_search($userId, $ids, true);

        return [
            'previous' => $index === false || $index === 0 ? null : $ids[$index - 1],
            'next' => $index === false ? null : ($ids[$index + 1] ?? null),
        ];
    }

    /** Storage path of a visible applicant's photo, or null. */
    public function photoPath(int $userId): ?string
    {
        return ApplicantProfile::query()->whereKey($userId)
            ->whereIn('user_id', $this->visible()->select('users.id'))
            ->value('avatar_path');
    }

    public function isSaved(int $viewerId, int $userId): bool
    {
        return SavedApplicant::query()->where('staff_user_id', $viewerId)->where('applicant_user_id', $userId)->exists();
    }

    public function save(int $viewerId, int $userId): void
    {
        SavedApplicant::query()->insertOrIgnore(['staff_user_id' => $viewerId, 'applicant_user_id' => $userId, 'created_at' => now()]);
    }

    public function unsave(int $viewerId, int $userId): void
    {
        SavedApplicant::query()->where('staff_user_id', $viewerId)->where('applicant_user_id', $userId)->delete();
    }

    /**
     * @param  Builder<User>  $query
     * @return Builder<User>
     */
    private function order(Builder $query, string $sort, int $viewerId): Builder
    {
        if ($sort === 'saved') {
            $query->orderByDesc(SavedApplicant::query()->selectRaw('count(*)')
                ->whereColumn('applicant_user_id', 'users.id')->where('staff_user_id', $viewerId));
        }

        if ($sort !== 'name') {
            // Most time worked first: finished months plus the running stretch up to this month.
            $query->orderByDesc(ApplicantProfile::query()
                ->selectRaw('experience_months + (case when experience_open_from is null then 0 else ? - experience_open_from end)', [ExperienceSpan::monthIndex(now(config('app.local_timezone')))])
                ->whereColumn('applicant_profiles.user_id', 'users.id'));
        }

        return $query->orderBy('users.name')->orderBy('users.id');
    }

    /**
     * Visible applicants narrowed by the list's search and availability filter.
     *
     * @return Builder<User>
     */
    private function filtered(ApplicantIndexFilters $filters): Builder
    {
        $query = match ($filters->status) {
            'unverified' => $this->applicants()->whereNull('users.email_verified_at'),
            'suspended' => $this->applicants()->whereNotNull('users.suspended_at'),
            'hidden' => $this->applicants()->whereNull('users.suspended_at')
                ->whereDoesntHave('applicantProfile', fn (Builder $profile) => $profile->where('is_visible_to_agencies', true)),
            default => $this->visible(),
        };

        if ($filters->q !== null) {
            $pattern = $this->likePattern($filters->q);

            $query->where(function (Builder $sub) use ($pattern, $filters): void {
                $this->whereContains($sub, 'users.name', $pattern);
                // Only superadmins can ask for a status, and people write to them about an email address.
                $sub->when($filters->status !== null, fn (Builder $byEmail) => $this->orWhereContains($byEmail, 'users.email', $pattern));
                $sub->orWhereHas('applicantProfile', fn (Builder $profile) => $this->whereContains($profile, 'applicant_profiles.headline', $pattern))
                    ->orWhereHas('skills', fn (Builder $skills) => $this->whereContains($skills, 'applicant_skills.skill_name', $pattern));
            });
        }

        if ($filters->availability !== null) {
            $query->whereHas('applicantProfile', fn (Builder $profile) => $profile->where('availability', $filters->availability));
        }

        return $query;
    }

    /** @return Builder<User> */
    private function visible(): Builder
    {
        return $this->applicants()
            ->whereNull('users.suspended_at')
            ->whereHas('applicantProfile', fn (Builder $profile) => $profile->where('is_visible_to_agencies', true));
    }

    /** @return Builder<User> */
    private function applicants(): Builder
    {
        return User::query()->role(Role::Applicant->value);
    }
}
