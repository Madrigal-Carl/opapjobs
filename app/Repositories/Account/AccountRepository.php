<?php

namespace App\Repositories\Account;

use App\Enums\Role;
use App\Models\Agency;
use App\Models\JobPost;
use App\Models\User;
use App\Support\AccountIndexFilters;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;

class AccountRepository
{
    /**
     * One agency's staff, or every agency's admins and staff when no agency is given.
     *
     * @return LengthAwarePaginator<int, User>
     */
    public function paginate(?int $agencyId, AccountIndexFilters $filters): LengthAwarePaginator
    {
        $query = $this->accounts($agencyId)->with('staffProfile')->withCount('jobPostsPosted');

        if ($agencyId === null) {
            $query->with([
                'agency:id,agency_name,admin_user_id,deleted_at', 'creator:id,name', 'roles:id,name',
                'agency.staffUsers' => fn ($staff) => $staff->whereNull('suspended_at')
                    ->whereIn('users.id', User::query()->role(Role::Agency->value)->select('users.id'))->orderBy('name'),
                'auditLogs' => fn ($logs) => $logs->changesOnly()->latest()->latest('id')->limit(3),
            ]);

            if ($filters->role !== null) {
                $query->role($filters->role);
            }
        }

        if ($filters->q !== null) {
            $term = '%'.mb_strtolower($filters->q).'%';

            $query->where(function (Builder $sub) use ($term, $agencyId): void {
                $sub->whereRaw('lower(users.name) like ?', [$term])
                    ->orWhereRaw('lower(users.email) like ?', [$term])
                    ->when($agencyId === null, fn (Builder $sub) => $sub
                        ->orWhereHas('agency', fn (Builder $agency) => $agency->whereRaw('lower(agencies.agency_name) like ?', [$term])));
            });
        }

        match ($filters->status) {
            'active' => $query->whereNull('suspended_at'),
            'suspended' => $query->whereNotNull('suspended_at'),
            'archived' => $query->onlyTrashed(),
            default => null,
        };

        $results = $query
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->paginate($filters->perPage, ['*'], 'page', $filters->page)
            ->withQueryString();

        if ($results->currentPage() > $results->lastPage()) {
            $results = $query->paginate($filters->perPage, ['*'], 'page', $results->lastPage(), total: $results->total())
                ->withQueryString();
        }

        return $results;
    }

    /** @return array{total_staff: int, active: int, suspended: int, jobs_created: int} */
    public function kpis(?int $agencyId): array
    {
        $base = fn (): Builder => $this->accounts($agencyId);

        return [
            'total_staff' => $base()->count(),
            'active' => $base()->whereNull('suspended_at')->count(),
            'suspended' => $base()->whereNotNull('suspended_at')->count(),
            'jobs_created' => JobPost::query()->whereIn('posted_by_user_id', $base()->select('users.id'))->count(),
        ];
    }

    public function seatCountForAgency(int $agencyId): int
    {
        return User::query()
            ->where('agency_id', $agencyId)
            ->role(Role::seatHolders())
            ->whereNull('deleted_at')
            ->count();
    }

    public function lockAgency(int $agencyId): Agency
    {
        return Agency::query()->whereKey($agencyId)->lockForUpdate()->firstOrFail();
    }

    /** Locks an agency for a change to one of its existing accounts, even when the agency itself is archived. */
    public function lockAgencyWithTrashed(int $agencyId): Agency
    {
        return Agency::withTrashed()->whereKey($agencyId)->lockForUpdate()->firstOrFail();
    }

    public function agencyIdOf(int $userId): int
    {
        return (int) User::withTrashed()->whereKey($userId)->whereNotNull('agency_id')->valueOrFail('agency_id');
    }

    /**
     * The agencies a superadmin can add an account to, with their seats and current admin.
     *
     * @return Collection<int, Agency>
     */
    public function agencyOptions(): Collection
    {
        return Agency::query()->with('adminUser:id,name')
            ->withCount(['staffUsers as seats_used' => fn (Builder $staff) => $staff->whereIn('users.id', User::query()->role(Role::seatHolders())->select('users.id'))])
            ->orderBy('agency_name')->get(['id', 'agency_name', 'admin_user_id', 'agency_user_limit']);
    }

    public function agencyUserLimit(int $agencyId): int
    {
        return (int) Agency::query()->whereKey($agencyId)->value('agency_user_limit');
    }

    public function findVisibleForUpdate(?int $agencyId, int $userId, bool $archived = false): User
    {
        return $this->accounts($agencyId)
            ->with('staffProfile')
            ->when($archived, fn (Builder $query) => $query->onlyTrashed())
            ->lockForUpdate()
            ->findOrFail($userId);
    }

    public function findApplicantForUpdate(int $userId): User
    {
        return User::query()->role(Role::Applicant->value)->lockForUpdate()->findOrFail($userId);
    }

    public function findByEmailForUpdate(string $email): ?User
    {
        return User::query()->whereRaw('lower(email) = ?', [mb_strtolower(trim($email))])->lockForUpdate()->first();
    }

    public function emailExists(string $email, ?int $excludeUserId = null): bool
    {
        return User::withTrashed()
            ->whereRaw('lower(email) = ?', [mb_strtolower(trim($email))])
            ->when($excludeUserId !== null, fn ($query) => $query->whereKeyNot($excludeUserId))
            ->exists();
    }

    public function isAgencyAdmin(int $userId): bool
    {
        return Agency::withTrashed()->where('admin_user_id', $userId)->exists();
    }

    public function anotherSuperadminExists(int $exceptUserId): bool
    {
        return User::query()->role(Role::Superadmin->value)->whereNull('suspended_at')->whereKeyNot($exceptUserId)->exists();
    }

    /** @return Collection<int, User> */
    public function superadmins(bool $lock = false): Collection
    {
        return User::query()->role(Role::Superadmin->value)->orderBy('id')
            ->when($lock, fn (Builder $query) => $query->lockForUpdate())->get();
    }

    public function deleteSessionsFor(int $userId): void
    {
        DB::table('sessions')->where('user_id', $userId)->delete();
    }

    /** @return Builder<User> */
    private function accounts(?int $agencyId): Builder
    {
        return $agencyId === null
            ? User::query()->whereNotNull('agency_id')->role(Role::seatHolders())
            : User::query()->where('agency_id', $agencyId)->role(Role::Agency->value);
    }
}
