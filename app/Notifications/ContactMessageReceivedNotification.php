<?php

namespace App\Notifications;

use App\Enums\ContactSubject;
use App\Models\ContactMessage;
use App\Models\User;
use Illuminate\Notifications\Notification;
use Illuminate\Support\Str;

/** Bell only: tells superadmins a Contact Us message arrived. Listing reports stand out in red. */
class ContactMessageReceivedNotification extends Notification
{
    public function __construct(public ContactMessage $message) {}

    /** @return array<int, string> */
    public function via(User $notifiable): array
    {
        return ['database', 'broadcast'];
    }

    /**
     * @return array{icon: string, tone: string, title: string, body: string, url: string}
     */
    public function toArray(User $notifiable): array
    {
        $isReport = $this->message->subject === ContactSubject::Listing;
        $from = $this->message->name ?: $this->message->email;

        return [
            'icon' => $isReport ? 'shield' : 'inbox',
            'tone' => $isReport ? 'red' : 'navy',
            'title' => $isReport ? __('New listing report') : __('New Contact Us message'),
            'body' => $from.': '.Str::limit($this->message->message, 90),
            'url' => route('dashboard.system.contact-messages'),
        ];
    }
}
