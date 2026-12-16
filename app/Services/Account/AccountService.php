<?php

namespace App\Services\Account;

use App\Data\Account\StoreAccountData;
use App\Data\Account\UpdateAccountData;
use App\Enums\DataScope;
use App\Enums\Role;
use App\Events\StaffAccountCreated;
use App\Exceptions\Account\AccountLimitReachedException;
use App\Exceptions\Account\AgencyAdminProtectedException;
use App\Exceptions\Account\AgencyRequiredException;
use App\Exceptions\Account\DuplicateAccountEmailException;
use App\Models\Agency;
use App\Models\User;
use App\Repositories\Account\AccountRepository;
use App\Repositories\AuditLogRepository;
use App\Services\Agency\SystemAgencyService;
use App\Support\AccountIndexFilters;
use App\Support\DataScopeResolver;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\Password;

class AccountService
{
    public function __construct(
        private AccountRepository $accounts,
        private AuditLogRepository $auditLogs,
        private SystemAgencyService $agencies,
    ) {}

    /** @return array{staff: ?LengthAwarePaginator<int, User>, kpis: ?array{total_staff: int, active: int, suspended: int, jobs_created: int}, seats: ?array{used: int, limit: int}} */
    public function list(User $user, AccountIndexFilters $filters, bool $includeStaff, bool $includeKpis, bool $includeSeats): array
    {
        $agencyId = $this->agencyIdFor($user);

        return [
            'staff' => $includeStaff ? $this->accounts->paginate($agencyId, $filters) : null,
            'kpis' => $includeKpis ? $this->accounts->kpis($agencyId) : null,
            'seats' => $includeSeats && $agencyId !== null ? [
                'used' => $this->accounts->seatCountForAgency($agencyId),
                'limit' => $this->accounts->agencyUserLimit($agencyId),
            ] : null,
        ];
    }

    /** @return Collection<int, Agency> */
    public function agencyOptions(): Collection
    {
        return $this->accounts->agencyOptions();
    }

    /**
     * Adds a staff account to the admin's own agency. A superadmin picks the agency and the
     * role; a new admin takes over from the agency's current one, who becomes staff.
     */
    public function create(User $actor, StoreAccountData $data): User
    {
        $ownAgencyId = $this->agencyIdFor($actor);
        $agency = $this->accounts->lockAgency($ownAgencyId ?? (int) $data->agencyId);

        if ($this->accounts->emailExists($data->email)) {
            throw new DuplicateAccountEmailException;
        }

        $this->ensureFreeSeat($agency, $ownAgencyId === null ? 'agency_id' : null);

        $user = User::query()->create([
            'name' => trim($data->name),
            'email' => mb_strtolower(trim($data->email)),
            'password' => config('auth.staff_default_password'),
            'agency_id' => $agency->id,
            'created_by_user_id' => $actor->id,
        ]);

        $user->forceFill(['must_change_password' => true])->save();

        $user->syncRoles([Role::Agency->value]);
        $user->staffProfile()->create([
            'phone' => $this->nullable($data->phone),
            'notes' => $this->notes($data->notes),
        ]);

        $this->auditLogs->log($actor, 'account.created', $user, ['name', 'email'], $data->ipAddress);

        if ($ownAgencyId === null && $data->role === Role::Admin) {
            $this->agencies->changeAdmin($actor, $agency->id, $user->id, $data->ipAddress);
        }

        StaffAccountCreated::dispatch($user);

        return $user;
    }

    public function update(User $actor, int $userId, UpdateAccountData $data): User
    {
        $user = $this->lockAccount($actor, $userId);

        if ($this->accounts->emailExists($data->email, $user->id)) {
            throw new DuplicateAccountEmailException;
        }

        $changed = [];
        $attributes = [];

        if ($user->name !== trim($data->name)) {
            $attributes['name'] = trim($data->name);
            $changed[] = 'name';
        }

        $email = mb_strtolower(trim($data->email));
        if ($user->email !== $email) {
            $attributes['email'] = $email;
            $changed[] = 'email';
        }

        if ($attributes !== []) {
            $user->forceFill($attributes)->save();
        }

        $profile = $user->staffProfile;
        $phone = $this->nullable($data->phone);
        // Notes belong to the agency: a superadmin neither sees nor changes them.
        $notes = $this->agencyIdFor($actor) === null ? $profile?->notes : $this->notes($data->notes);

        foreach (['phone' => $phone, 'notes' => $notes] as $field => $value) {
            if ($profile?->{$field} !== $value) {
                $changed[] = $field;
            }
        }

        $user->staffProfile()->updateOrCreate([], ['phone' => $phone, 'notes' => $notes]);

        if ($changed !== []) {
            $this->auditLogs->log($actor, 'account.updated', $user, $changed, $data->ipAddress);
        }

        if ($data->resetPassword) {
            $this->resetPassword($actor, $user, $data->ipAddress);
        }

        return $user->load('staffProfile');
    }

    /** A superadmin can suspend an agency's admin by naming the staff member who takes over. */
    public function changeStatus(User $actor, int $userId, string $status, string $ipAddress, ?int $newAdminId = null): User
    {
        $user = $this->lockAccount($actor, $userId);

        if ($status === 'suspended' && $user->suspended_at === null) {
            if ($newAdminId !== null && $this->agencyIdFor($actor) === null && $user->agency->admin_user_id === $user->id) {
                $this->agencies->changeAdmin($actor, $user->agency->id, $newAdminId, $ipAddress);
                $user->load('agency');
            }

            $this->ensureNotAgencyAdmin($user);
            $user->forceFill(['suspended_at' => now()])->save();
            $this->accounts->deleteSessionsFor($user->id);
            $this->auditLogs->log($actor, 'account.suspended', $user, [], $ipAddress);
        }

        if ($status === 'active' && $user->suspended_at !== null) {
            $user->forceFill(['suspended_at' => null])->save();
            $this->auditLogs->log($actor, 'account.reactivated', $user, [], $ipAddress);
        }

        return $user->load('staffProfile');
    }

    public function archive(User $actor, int $userId, string $ipAddress): User
    {
        $user = $this->lockAccount($actor, $userId);
        $this->ensureNotAgencyAdmin($user);

        $user->delete();
        $this->accounts->deleteSessionsFor($user->id);
        $this->auditLogs->log($actor, 'account.archived', $user, [], $ipAddress);

        return $user;
    }

    /** Brings an archived account back when its agency still has a free staff seat. */
    public function restore(User $actor, int $userId, string $ipAddress): User
    {
        $user = $this->lockAccount($actor, $userId, archived: true);
        $this->ensureFreeSeat($user->agency);

        $user->restore();
        $this->auditLogs->log($actor, 'account.restored', $user, [], $ipAddress);

        return $user;
    }

    /** The agency whose accounts the actor manages, or null for a superadmin, who manages every agency's. */
    private function agencyIdFor(User $actor): ?int
    {
        return match (DataScopeResolver::for($actor)) {
            DataScope::All => null,
            DataScope::Agency => (int) $actor->agency_id,
            default => throw new AgencyRequiredException,
        };
    }

    /** Locks the agency before the account, in the same order as an admin change, so the two cannot cross. */
    private function lockAccount(User $actor, int $userId, bool $archived = false): User
    {
        $agencyId = $this->agencyIdFor($actor);
        $this->accounts->lockAgencyWithTrashed($agencyId ?? $this->accounts->agencyIdOf($userId));

        return $this->accounts->findVisibleForUpdate($agencyId, $userId, $archived);
    }

    private function ensureFreeSeat(Agency $agency, ?string $field = null): void
    {
        if ($agency->agency_user_limit > 0 && $this->accounts->seatCountForAgency($agency->id) >= $agency->agency_user_limit) {
            throw new AccountLimitReachedException($field);
        }
    }

    /**
     * Puts the account back on the default password, signed out everywhere. The email must be
     * verified again, because other people know the default password too.
     */
    private function resetPassword(User $actor, User $user, string $ipAddress): void
    {
        $user->forceFill([
            'password' => config('auth.staff_default_password'),
            'must_change_password' => true,
            'email_verified_at' => null,
            'remember_token' => null,
        ])->save();
        $this->accounts->deleteSessionsFor($user->id);
        Password::broker()->deleteToken($user);
        $this->auditLogs->log($actor, 'account.password_reset', $user, [], $ipAddress);
        dispatch(fn () => $user->sendEmailVerificationNotification())->afterCommit();
    }

    /** An agency always keeps its one admin: they can be replaced, not suspended or archived. */
    private function ensureNotAgencyAdmin(User $user): void
    {
        if ($user->agency->admin_user_id === $user->id) {
            throw new AgencyAdminProtectedException;
        }
    }

    private function nullable(?string $value): ?string
    {
        $value = $value === null ? null : trim($value);

        return $value === '' ? null : $value;
    }

    private function notes(?string $value): ?string
    {
        $value = $this->nullable($value);

        return $value === null ? null : mb_substr($value, 0, 1000);
    }
}
