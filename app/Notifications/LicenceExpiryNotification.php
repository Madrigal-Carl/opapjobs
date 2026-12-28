<?php

namespace App\Notifications;

use App\Models\Agency;
use App\Models\User;
use Illuminate\Notifications\Notification;

/** Bell only: a verified agency's DMW licence expires soon, or expired today. */
class LicenceExpiryNotification extends Notification
{
    public function __construct(public Agency $agency, public int $daysLeft) {}

    /** @return array<int, string> */
    public function via(User $notifiable): array
    {
        return ['database', 'broadcast'];
    }

    /** @return array{icon: string, tone: string, title: string, body: string, url: string} */
    public function toArray(User $notifiable): array
    {
        return [
            'icon' => 'shield',
            'tone' => 'amber',
            'title' => $this->daysLeft < 0 ? __('Licence expired') : __('Licence expires in :days days', ['days' => $this->daysLeft]),
            'body' => $this->daysLeft < 0
                ? __(':agency is no longer shown as verified.', ['agency' => $this->agency->agency_name])
                : __('Check :agency’s new DMW licence and update the date.', ['agency' => $this->agency->agency_name]),
            'url' => route('dashboard.system.agencies.show', $this->agency),
        ];
    }
}
