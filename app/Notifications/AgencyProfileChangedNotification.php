<?php

namespace App\Notifications;

use App\Models\Agency;
use App\Models\User;
use Illuminate\Notifications\Notification;
use Illuminate\Support\Str;

/** Bell only: tells superadmins an agency admin changed their public profile. */
class AgencyProfileChangedNotification extends Notification
{
    /** @param list<string> $changed Changed columns, plus "logo". */
    public function __construct(public Agency $agency, public array $changed) {}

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
        $fields = collect($this->changed)
            ->map(fn (string $column): string => Str::of($column)->replaceEnd('_url', '')->replace('_', ' ')->ucfirst()->toString())
            ->join(', ');

        return [
            'icon' => 'building',
            'tone' => 'teal',
            'title' => __('Agency profile updated'),
            'body' => __(':agency changed: :fields.', ['agency' => $this->agency->agency_name, 'fields' => $fields]),
            'url' => route('dashboard.system.agencies.show', $this->agency->id),
        ];
    }
}
