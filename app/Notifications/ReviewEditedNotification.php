<?php

namespace App\Notifications;

use App\Models\AgencyReview;
use App\Models\User;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class ReviewEditedNotification extends Notification implements ShouldQueue
{
    use Queueable;

    /** Retries ride out a briefly unavailable mail server. */
    public int $tries = 3;

    public int $backoff = 60;

    public function __construct(public AgencyReview $review, public string $reason)
    {
        $this->afterCommit();
    }

    /** @return array<int, string> */
    public function via(User $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(User $notifiable): MailMessage
    {
        $agency = $this->review->agency->agency_name ?? __('the agency');

        return (new MailMessage)
            ->subject(__('Your review of :agency was edited', ['agency' => $agency]))
            ->greeting(__('Hello :name,', ['name' => $notifiable->name]))
            ->line(__('A moderator edited your review of :agency.', ['agency' => $agency]))
            ->line(__('Reason: :reason', ['reason' => $this->reason]));
    }
}
