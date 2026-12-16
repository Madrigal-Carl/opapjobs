<?php

namespace App\Notifications;

use App\Models\User;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/** Asks the owner of a staff account to confirm a sign-in made with the default password. */
class VerifySignInNotification extends Notification
{
    public function __construct(public string $url, public string $device, public int $minutes) {}

    /**
     * Get the notification's delivery channels.
     *
     * @return array<int, string>
     */
    public function via(User $notifiable): array
    {
        return ['mail'];
    }

    /**
     * Get the mail representation of the notification.
     */
    public function toMail(User $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject(__('Verify your email to finish signing in'))
            ->greeting(__('Hello :name,', ['name' => $notifiable->name]))
            ->line(__('You just signed in on :device. Verify your email to choose your own password.', ['device' => $this->device]))
            ->action(__('Verify my email'), $this->url)
            ->line(__('You can open this link on any device. It works for :count minutes.', ['count' => $this->minutes]))
            ->line(__('If you did not sign in, ignore this email and tell your administrator.'));
    }
}
