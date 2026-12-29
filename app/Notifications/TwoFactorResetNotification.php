<?php

namespace App\Notifications;

use App\Models\User;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/** Email only: a hijacker who got in would see the bell, but the real owner still reads the inbox. */
class TwoFactorResetNotification extends Notification implements ShouldQueue
{
    use Queueable;

    /** Retries ride out a briefly unavailable mail server. */
    public int $tries = 3;

    public int $backoff = 60;

    public function __construct()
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
        return (new MailMessage)
            ->subject(__('Your two-factor sign-in was reset'))
            ->greeting(__('Hello :name,', ['name' => $notifiable->name]))
            ->line(__('Two-factor sign-in on your :app account was reset, and you were signed out everywhere. Your password is the same.', ['app' => config('app.name')]))
            ->line(__('Sign in with your password, then set up two-factor again.'))
            ->action(__('Sign in'), route('login'))
            ->line(__('Didn’t ask for this? Change your password now with Forgot password on the sign-in page, then tell us through the Contact Us page.'));
    }
}
