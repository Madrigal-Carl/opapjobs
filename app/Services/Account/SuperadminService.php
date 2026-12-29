<?php

namespace App\Services\Account;

use App\Enums\Role;
use App\Events\StaffAccountCreated;
use App\Exceptions\Account\DuplicateAccountEmailException;
use App\Models\User;
use App\Repositories\Account\AccountRepository;
use App\Repositories\AuditLogRepository;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/** OPAP's own accounts. They belong to no agency, so AccountService never lists or changes them. */
class SuperadminService
{
    public function __construct(private AccountRepository $accounts, private AuditLogRepository $audit) {}

    /** @return Collection<int, User> */
    public function list(): Collection
    {
        return $this->accounts->superadmins();
    }

    /** The random password is never shown: the person chooses theirs from the emailed link. */
    public function invite(User $actor, string $name, string $email, string $ipAddress): void
    {
        if ($this->accounts->emailExists($email)) {
            throw ValidationException::withMessages(['email' => (new DuplicateAccountEmailException)->getMessage()]);
        }

        $user = User::query()->create([
            'name' => trim($name), 'email' => mb_strtolower(trim($email)),
            'password' => Str::random(32), 'created_by_user_id' => $actor->id,
        ]);
        $user->assignRole(Role::Superadmin->value);
        $this->audit->log($actor, 'account.superadmin_created', $user, ['name', 'email'], $ipAddress);
        StaffAccountCreated::dispatch($user);
    }

    /** Nobody can suspend themselves, so one active superadmin always remains. */
    public function changeStatus(User $actor, int $userId, string $status, string $ipAddress): void
    {
        // Every row is locked, so two superadmins can't suspend each other at the same moment.
        $superadmins = $this->accounts->superadmins(lock: true);
        $user = $superadmins->findOrFail($userId);
        $suspend = $status === 'suspended';

        if ($user->is($actor) || $superadmins->find($actor->id)?->suspended_at !== null) {
            throw ValidationException::withMessages(['status' => __('You can’t change your own access. Ask another superadmin.')]);
        }

        if ($suspend === ($user->suspended_at !== null)) {
            return;
        }

        $user->forceFill(['suspended_at' => $suspend ? now() : null])->save();
        if ($suspend) {
            $this->accounts->deleteSessionsFor($user->id);
        }
        $this->audit->log($actor, $suspend ? 'account.suspended' : 'account.reactivated', $user, [], $ipAddress);
    }
}
