<?php

namespace App\Notifications;

use App\Models\User;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/** Invites agency staff and superadmins to choose their password. Sent from a queued listener, so it is not queued again. */
class SetUpAccountNotification extends Notification
{
    public function __construct(public string $token) {}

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
            ->subject(__('Set up your :app account', ['app' => config('app.name')]))
            ->greeting(__('Hello :name,', ['name' => $notifiable->name]))
            ->line(__('This email is now your sign-in for :agency. Choose a password to start using it.', [
                // Only OPAP's own superadmins have no agency.
                'agency' => $notifiable->agency->agency_name ?? __('the OPAP superadmin console'),
            ]))
            ->action(__('Choose my password'), route('password.reset', ['token' => $this->token, 'email' => $notifiable->email]))
            ->line(__('This link works for :count minutes. After that, use Forgot password on the sign-in page to get a new one.', [
                'count' => config('auth.passwords.users.expire'),
            ]));
    }
}
