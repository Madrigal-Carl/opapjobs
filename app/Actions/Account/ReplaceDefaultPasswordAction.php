<?php

namespace App\Actions\Account;

use App\Models\User;
use App\Repositories\Account\AccountRepository;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class ReplaceDefaultPasswordAction
{
    public function __construct(private AccountRepository $accounts) {}

    /** Signs out every other session too: anyone who knows the default password may be waiting in one. */
    public function execute(User $user, #[\SensitiveParameter] string $password): void
    {
        DB::transaction(function () use ($user, $password): void {
            $user->forceFill([
                'password' => $password,
                'must_change_password' => false,
                'remember_token' => Str::random(60),
            ])->save();
            $this->accounts->deleteSessionsFor($user->id);
        });
    }
}
