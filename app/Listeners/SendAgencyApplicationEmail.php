<?php

namespace App\Listeners;

use App\Events\ApplicationSubmitted;
use App\Events\ApplicationWithdrawn;
use App\Models\User;
use App\Notifications\AgencyApplicationNotification;
use Illuminate\Contracts\Queue\ShouldQueueAfterCommit;

/** Tells the agency that someone applied to its job post, or withdrew. */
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
        $post = $event->application->jobPost;

        // The admin takes over when the poster is not active staff of the agency.
        $recipient = collect([$post->poster, $post->agency->adminUser])->first(fn (?User $user): bool => $user !== null
            && $user->agency_id === $post->agency_id && ! $user->trashed() && $user->suspended_at === null);

        $recipient?->notify(new AgencyApplicationNotification(
            $event->application,
            withdrawn: $event instanceof ApplicationWithdrawn,
            cancelledInterview: $event instanceof ApplicationWithdrawn && $event->cancelledInterview,
        ));
    }
}
