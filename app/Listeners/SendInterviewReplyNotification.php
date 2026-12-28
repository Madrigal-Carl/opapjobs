<?php

namespace App\Listeners;

use App\Events\InterviewReplied;
use App\Models\User;
use App\Notifications\InterviewReplyNotification;
use Illuminate\Contracts\Queue\ShouldQueueAfterCommit;

/** Tells the job's poster and the agency admin how the applicant answered an interview booking. */
class SendInterviewReplyNotification implements ShouldQueueAfterCommit
{
    /** Retries ride out a briefly unavailable mail server. */
    public int $tries = 3;

    public int $backoff = 60;

    public function handle(InterviewReplied $event): void
    {
        // Like new applications: both see it in the bell, only the first active one is emailed.
        $event->interview->application->jobPost->staffRecipients()
            ->each(fn (User $user, int $index) => $user->notify(new InterviewReplyNotification(
                $event->interview, $event->reply, $event->note, email: $index === 0,
            )));
    }
}
