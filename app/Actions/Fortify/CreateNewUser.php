<?php

namespace App\Actions\Fortify;

use App\Concerns\PasswordValidationRules;
use App\Concerns\ProfileValidationRules;
use App\Enums\Role;
use App\Models\User;
use App\Support\LegalDocuments;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\ValidationException;
use Laravel\Fortify\Contracts\CreatesNewUsers;

class CreateNewUser implements CreatesNewUsers
{
    use PasswordValidationRules, ProfileValidationRules;

    /** Per connection; people in one office or internet cafe share it. */
    private const SIGN_UPS_PER_HOUR = 20;

    /**
     * Validate and create a newly registered user.
     *
     * @param  array<string, string>  $input
     */
    public function create(array $input): User
    {
        Validator::make($input, [
            ...$this->profileRules(),
            'password' => $this->passwordRules(),
            'terms' => ['accepted'],
        ], ['terms.accepted' => __('Agree to the Terms and the Privacy Policy to continue.')])->validate();

        // Every sign-up sends an email. Only real sign-ups count, so mistakes in the form don't use this up.
        $limiterKey = 'sign-up:'.request()->ip();

        if (RateLimiter::tooManyAttempts($limiterKey, self::SIGN_UPS_PER_HOUR)) {
            throw ValidationException::withMessages(['email' => __('Too many accounts were created from this connection. Please try again in an hour.')]);
        }

        RateLimiter::hit($limiterKey, 3600);

        return DB::transaction(function () use ($input): User {
            $user = User::create([
                'name' => $input['name'],
                'email' => $input['email'],
                'password' => $input['password'],
                'terms_accepted_at' => now(),
                'terms_version' => LegalDocuments::VERSION,
            ]);

            $user->assignRole(Role::Applicant->value);

            return $user;
        });
    }
}
