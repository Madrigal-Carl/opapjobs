<?php

namespace App\Notifications;

use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/** Not queued: the queue may be what stopped. */
class SiteProblemNotification extends Notification
{
    /** @param list<string> $lines */
    public function __construct(public string $title, public array $lines) {}

    /** @return array<int, string> */
    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        return (new MailMessage)
            ->error()
            ->subject($this->title.' · '.config('app.name'))
            ->greeting($this->title)
            ->lines($this->lines)
            ->action(__('Open System health'), route('dashboard.system.health'));
    }

    /** @return array{icon: string, tone: string, title: string, body: string, url: string} */
    public function toArray(object $notifiable): array
    {
        return [
            'icon' => 'shield',
            'tone' => 'red',
            'title' => $this->title,
            'body' => implode(' ', array_slice($this->lines, 0, 2)),
            'url' => route('dashboard.system.health'),
        ];
    }
}
