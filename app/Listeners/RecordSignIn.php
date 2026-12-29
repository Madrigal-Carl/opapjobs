<?php

namespace App\Listeners;

use App\Models\User;
use App\Repositories\AuditLogRepository;
use Illuminate\Auth\Events\Failed;
use Illuminate\Auth\Events\Login;
use Illuminate\Http\Request;
use Laravel\Fortify\Events\TwoFactorAuthenticationFailed;

/** Sign-in history for the audit log. An email no account uses is not recorded: there is nothing to protect, and people type passwords there by mistake. */
class RecordSignIn
{
    public function __construct(private AuditLogRepository $audit, private Request $request) {}

    public function handle(Login|Failed|TwoFactorAuthenticationFailed $event): void
    {
        $user = $event->user;

        if (! $user instanceof User) {
            return;
        }

        $failure = match (true) {
            $event instanceof Failed => __('Wrong password'),
            $event instanceof TwoFactorAuthenticationFailed => __('Wrong two-factor code'),
            // The password was right, but AttemptToAuthenticate signs them straight out again.
            $user->suspended_at !== null => __('Account is suspended'),
            default => null,
        };

        // A record that can't be written must not keep people out.
        rescue(fn () => $failure === null
            ? $this->audit->record($user, 'account.signed_in', $user, [], $this->request->ip())
            : $this->audit->record(null, 'account.sign_in_failed', $user, ['reason' => $failure], $this->request->ip()));
    }
}
