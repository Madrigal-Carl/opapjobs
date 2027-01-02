<?php

namespace App\Repositories\Agency;

use App\Enums\ContactMessageStatus;
use App\Enums\ContactSubject;
use App\Enums\Role;
use App\Models\Agency;
use App\Models\AgencyReview;
use App\Models\Application;
use App\Models\AuditLog;
use App\Models\ContactMessage;
use App\Models\JobPost;
use App\Models\User;
use App\Repositories\Site\Concerns\SearchesPublicText;
use App\Support\AgencyIndexFilters;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Str;

class SystemAgencyRepository
{
    use SearchesPublicText;

    /** @return LengthAwarePaginator<int, Agency> */
    public function paginate(AgencyIndexFilters $filters): LengthAwarePaginator
    {
        $query = $this->filtered($filters)->withCount([
            'staffUsers as seats_used' => fn ($users) => $users->role(Role::seatHolders()),
            'jobPosts as posts_count' => fn ($posts) => $posts->notArchived(),
            'reviews',
        ])->withAvg('reviews', 'rating');

        match ($filters->sort) {
            'newest' => $query->latest('agencies.created_at')->latest('agencies.id'),
            'staff' => $query->orderByDesc('seats_used')->orderBy('agencies.agency_name'),
            'posts' => $query->orderByDesc('posts_count')->orderBy('agencies.agency_name'),
            // Unrated agencies count as 0 so they sort last on every database (ratings start at 1).
            'rating' => $query->orderByDesc(
                AgencyReview::query()->selectRaw('coalesce(avg(rating), 0)')->whereColumn('agency_id', 'agencies.id')
            )->orderBy('agencies.agency_name'),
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
            'verified' => Agency::query()->licenceVerified()->count(),
            'suspended' => Agency::query()->whereNotNull('suspended_at')->count(),
            'seatsUsed' => User::query()->role(Role::seatHolders())->whereIn('agency_id', Agency::query()->select('id'))->count(),
            'seatsLimit' => (int) Agency::query()->sum('agency_user_limit'),
        ];
    }

    /** The stored logo path, archived agencies included; null when there is none. */
    public function logoPath(int $agencyId): ?string
    {
        return Agency::withTrashed()->whereKey($agencyId)->value('logo_path');
    }

    /** Includes archived agencies. */
    public function findWithTrashed(int $agencyId): Agency
    {
        return Agency::withTrashed()->findOrFail($agencyId);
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

    /** The agency's admin and staff accounts; each uses a seat. */
    public function seatCount(int $agencyId): int
    {
        return User::query()->where('agency_id', $agencyId)->role(Role::seatHolders())->count();
    }

    /** Any stored job post counts, archived ones included. */
    public function hasJobPosts(int $agencyId): bool
    {
        return JobPost::query()->where('agency_id', $agencyId)->exists();
    }

    /** @param array<string, mixed> $attributes */
    public function create(array $attributes): Agency
    {
        return Agency::query()->create($attributes);
    }

    /** A new agency admin. The random password is never shown: they choose theirs from the emailed link. */
    public function createAdmin(Agency $agency, User $actor, string $name, string $email): User
    {
        $user = User::query()->create([
            'name' => trim($name),
            'email' => mb_strtolower(trim($email)),
            'password' => Str::random(32),
            'agency_id' => $agency->id,
            'created_by_user_id' => $actor->id,
        ]);
        $user->syncRoles([Role::Admin->value]);
        $user->staffProfile()->create([]);

        return $user;
    }

    /** One of the agency's own active, non-archived staff (role `agency`), or null. */
    public function findAdminCandidate(int $agencyId, int $userId): ?User
    {
        return User::query()->whereKey($userId)->where('agency_id', $agencyId)
            ->whereNull('suspended_at')->role(Role::Agency->value)->first();
    }

    /**
     * Everything the Agency detail page shows besides the agency itself.
     *
     * @return array{admin: ?User, createdBy: ?User, staff: Collection<int, User>, posts: Collection<int, JobPost>, applicationCount: int, rating: ?float, reviews: Collection<int, AgencyReview>, activity: Collection<int, AuditLog>}
     */
    public function details(Agency $agency): array
    {
        $staff = User::query()->where('agency_id', $agency->id)->role(Role::Agency->value)
            ->orderBy('name')->get(['id', 'name', 'email', 'suspended_at']);
        $status = JobPost::displayStatusExpression();
        $posts = JobPost::query()->where('agency_id', $agency->id)->notArchived()
            ->select(['id', 'job_title', 'closing_date'])
            ->selectRaw("{$status['sql']} as listed_status", $status['bindings'])
            ->latest('created_at')->latest('id')->get();
        $postIds = JobPost::query()->where('agency_id', $agency->id)->pluck('id');
        $staffIds = User::withTrashed()->where('agency_id', $agency->id)->pluck('id');
        $average = AgencyReview::query()->where('agency_id', $agency->id)->avg('rating');

        return [
            'admin' => $agency->admin_user_id === null ? null : User::withTrashed()->find($agency->admin_user_id),
            'createdBy' => User::withTrashed()->find($agency->created_by_user_id),
            'staff' => $staff,
            'posts' => $posts,
            'applicationCount' => Application::query()->whereIn('job_post_id', $postIds)->count(),
            'rating' => $average === null ? null : round((float) $average, 1),
            'reviews' => AgencyReview::query()->where('agency_id', $agency->id)->latest('created_at')->latest('id')->get(),
            'activity' => AuditLog::query()->changesOnly()->with('actor:id,name')
                ->where(fn (Builder $query) => $query
                    ->where(fn (Builder $own) => $own->where('subject_type', Agency::class)->where('subject_id', $agency->id))
                    ->orWhere(fn (Builder $jobs) => $jobs->where('subject_type', JobPost::class)->whereIn('subject_id', $postIds))
                    ->orWhere(fn (Builder $users) => $users->where('subject_type', User::class)->whereIn('subject_id', $staffIds)))
                ->latest('created_at')->latest('id')->limit(50)->get(),
        ];
    }

    /**
     * Display names for audit subjects: job titles and user names, archived ones included.
     *
     * @param  Collection<int, AuditLog>  $entries
     * @return array{job_posts: array<int, string>, users: array<int, string>}
     */
    public function subjectLabels(Collection $entries): array
    {
        $ids = fn (string $type) => $entries->where('subject_type', $type)->pluck('subject_id')->unique()->all();

        return [
            'job_posts' => JobPost::query()->whereKey($ids(JobPost::class))->pluck('job_title', 'id')->all(),
            'users' => User::withTrashed()->whereKey($ids(User::class))->pluck('name', 'id')->all(),
        ];
    }

    /**
     * Agencies still working on the site, with what the watchlist looks at. Hidden reviews don't count.
     * shortcut: reads every agency, fine for a few hundred; filter in SQL past a few thousand.
     *
     * @return Collection<int, Agency>
     */
    public function forWatchlist(): Collection
    {
        return Agency::query()->whereNull('suspended_at')->orderBy('agency_name')
            ->select(['id', 'agency_name', 'licence_expires_on'])
            ->withCount('reviews')->withAvg('reviews', 'rating')
            ->selectSub(ContactMessage::query()->selectRaw('count(*)')
                ->join('job_posts', 'job_posts.id', '=', 'contact_messages.job_post_id')
                ->whereColumn('job_posts.agency_id', 'agencies.id')
                ->where('contact_messages.subject', ContactSubject::Listing)
                ->where('contact_messages.status', '<>', ContactMessageStatus::Resolved), 'open_reports')
            ->get();
    }

    /** @return Builder<Agency> */
    private function filtered(AgencyIndexFilters $filters): Builder
    {
        $query = match ($filters->status) {
            'archived' => Agency::onlyTrashed(),
            'active' => Agency::query()->whereNull('agencies.suspended_at'),
            'suspended' => Agency::query()->whereNotNull('agencies.suspended_at'),
            default => Agency::withTrashed(),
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
