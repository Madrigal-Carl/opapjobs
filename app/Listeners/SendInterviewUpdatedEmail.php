<?php

namespace App\Listeners;

use App\Events\InterviewUpdated;
use App\Notifications\InterviewUpdatedNotification;
use Illuminate\Contracts\Queue\ShouldQueueAfterCommit;

class SendInterviewUpdatedEmail implements ShouldQueueAfterCommit
{
    /** Retries ride out a briefly unavailable mail server. */
    public int $tries = 3;

    public int $backoff = 60;

    /**
     * Handle the event.
     */
    public function handle(InterviewUpdated $event): void
    {
        $applicant = $event->interview->application->applicant;

        if ($applicant->trashed()) {
            return;
        }

        $applicant->notify(new InterviewUpdatedNotification($event->interview, $event->status));
    }
}
