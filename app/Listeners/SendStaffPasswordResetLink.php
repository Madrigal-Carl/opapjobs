<?php

namespace App\Listeners;

use App\Events\StaffAccountCreated;
use Illuminate\Contracts\Queue\ShouldQueueAfterCommit;
use Illuminate\Support\Facades\Password;

class SendStaffPasswordResetLink implements ShouldQueueAfterCommit
{
    /**
     * Someone starting on the default password verifies their email first; anyone else
     * has no usable password yet and gets a link to set one.
     */
    public function handle(StaffAccountCreated $event): void
    {
        if ($event->user->must_change_password) {
            $event->user->sendEmailVerificationNotification();

            return;
        }

        Password::broker()->sendResetLink([
            'email' => $event->user->email,
        ]);
    }
}
