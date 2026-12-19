<?php

namespace App\Notifications;

use App\Models\User;
use Illuminate\Notifications\Notification;

/** Bell only, weekly: agencies whose DMW licence OPAP hasn't checked yet. */
class UnverifiedLicencesNotification extends Notification
{
    public function __construct(public int $count) {}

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
        return [
            'icon' => 'shield',
            'tone' => 'amber',
            'title' => trans_choice(':count licence to check|:count licences to check', $this->count),
            'body' => __('Applicants see a warning on these agencies until you verify them.'),
            'url' => route('dashboard.system.agencies'),
        ];
    }
}
