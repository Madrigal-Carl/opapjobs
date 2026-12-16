<?php

namespace App\Actions\Fortify;

use App\Actions\Account\ReplaceDefaultPasswordAction;
use App\Concerns\PasswordValidationRules;
use App\Models\User;
use Illuminate\Support\Facades\Validator;
use Laravel\Fortify\Contracts\ResetsUserPasswords;

class ResetUserPassword implements ResetsUserPasswords
{
    use PasswordValidationRules;

    public function __construct(private ReplaceDefaultPasswordAction $replaceDefaultPassword) {}

    /**
     * Validate and reset the user's forgotten password.
     *
     * @param  array<string, string>  $input
     */
    public function reset(User $user, array $input): void
    {
        Validator::make($input, [
            'password' => $this->passwordRules(),
        ])->validate();

        if ($user->must_change_password) {
            // The emailed link proves the address is theirs.
            $user->forceFill(['email_verified_at' => $user->email_verified_at ?? now()]);
            $this->replaceDefaultPassword->execute($user, $input['password']);

            return;
        }

        $user->forceFill([
            'password' => $input['password'],
        ])->save();
    }
}
