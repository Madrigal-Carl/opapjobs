<?php

namespace App\Services\Account;

use App\Models\User;
use App\Repositories\Account\AccountRepository;
use App\Repositories\Account\PersonalDataRepository;
use App\Repositories\AuditLogRepository;
use App\Services\Application\ApplicationService;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;

/**
 * Deletes a person's own account for good. Their details, files, letters and answers are erased and
 * the email is freed. What stays is anonymous: that someone applied to a job, how far they got,
 * and any agency review they wrote.
 */
class AccountErasureService
{
    public function __construct(
        private ApplicationService $applications,
        private AccountRepository $accounts,
        private PersonalDataRepository $personalData,
        private AuditLogRepository $audit,
    ) {}

    public function erase(User $user, string $ipAddress): void
    {
        foreach ($user->applications as $application) {
            if (! $application->stage->isTerminal()) {
                $this->applications->withdraw($user, $application->job_post_id, $ipAddress);
            }
        }

        $email = "deleted-{$user->id}-".Str::lower(Str::random(12)).'@deleted.invalid';
        $this->personalData->erase($user, $email);
        Password::broker()->deleteToken($user);
        $this->accounts->deleteSessionsFor($user->id);

        $user->forceFill([
            // Without an agency, an erased staff account can't be listed or restored.
            'agency_id' => null,
            'name' => 'Deleted account', 'email' => $email, 'email_verified_at' => null,
            'password' => Str::random(32), 'remember_token' => null, 'jobs_for_you_email' => false,
            'two_factor_secret' => null, 'two_factor_recovery_codes' => null, 'two_factor_confirmed_at' => null,
        ])->save();
        $user->delete();

        $this->audit->log($user, 'account.erased', $user, [], $ipAddress);
    }
}
