<?php

namespace App\Listeners;

use App\Events\StaffAccountCreated;
use App\Notifications\SetUpAccountNotification;
use Illuminate\Contracts\Queue\ShouldQueueAfterCommit;
use Illuminate\Support\Facades\Password;

class SendStaffSetUpLink implements ShouldQueueAfterCommit
{
    /** Retries ride out a briefly unavailable mail server. */
    public int $tries = 3;

    public int $backoff = 60;

    /**
     * Makes the token itself: sendResetLink() allows one a minute, which would drop a retry.
     */
    public function handle(StaffAccountCreated $event): void
    {
        if ($event->user->trashed()) {
            return;
        }

        $event->user->notify(new SetUpAccountNotification(Password::broker()->createToken($event->user)));
    }
}
