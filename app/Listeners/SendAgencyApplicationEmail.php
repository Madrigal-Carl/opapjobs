<?php

namespace App\Listeners;

use App\Events\ApplicationSubmitted;
use App\Events\ApplicationWithdrawn;
use App\Models\User;
use App\Notifications\AgencyApplicationNotification;
use Illuminate\Contracts\Queue\ShouldQueueAfterCommit;

/** Tells the agency that someone applied to its job post, or withdrew: by email and in the bell. */
class SendAgencyApplicationEmail implements ShouldQueueAfterCommit
{
    /** Retries ride out a briefly unavailable mail server. */
    public int $tries = 3;

    public int $backoff = 60;

    /**
     * Handle the event.
     */
    public function handle(ApplicationSubmitted|ApplicationWithdrawn $event): void
    {
        // The poster and the admin both see it in the bell; only the first active one is emailed,
        // so the admin takes over the email when the poster is not active staff of the agency.
        $recipients = $event->application->jobPost->staffRecipients();

        $recipients->each(fn (User $user, int $index) => $user->notify(new AgencyApplicationNotification(
            $event->application,
            withdrawn: $event instanceof ApplicationWithdrawn,
            cancelledInterview: $event instanceof ApplicationWithdrawn && $event->cancelledInterview,
            email: $index === 0,
        )));
    }
}
