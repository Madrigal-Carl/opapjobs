<?php

namespace App\Notifications;

use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;
use Illuminate\Support\HtmlString;

/** OPAP's answer to a Contact us message, sent to whatever address was typed in the form. */
class ContactReplyNotification extends Notification implements ShouldQueue
{
    use Queueable;

    /** Retries ride out a briefly unavailable mail server. */
    public int $tries = 3;

    public int $backoff = 60;

    public function __construct(public string $body, public string $sentOn)
    {
        $this->afterCommit();
    }

    /** @return array<int, string> */
    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        // The sender's name and words are left out: anyone could have typed them next to someone else's address.
        $mail = (new MailMessage)
            ->subject(__('A reply from :app', ['app' => config('app.name')]))
            ->greeting(__('Hello,'))
            ->line(__('You wrote to us on :date. Here is our reply:', ['date' => $this->sentOn]));

        foreach (preg_split('/\R\s*\R/', trim($this->body)) ?: [] as $paragraph) {
            $lines = array_map(fn (string $line): string => e(trim($line)), preg_split('/\R/', trim($paragraph)) ?: []);
            $mail->line(new HtmlString(implode('<br>', $lines)));
        }

        return $mail
            ->action(__('Write to us again'), route('contact'))
            ->line(__('Didn’t write to us? You can ignore this email.'));
    }
}
