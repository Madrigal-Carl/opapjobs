<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Notifications\DatabaseNotification;

/**
 * One bell row. `data` is what the notification's toArray() stored.
 *
 * @mixin DatabaseNotification
 */
class NotificationResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'icon' => $this->data['icon'] ?? 'bell',
            'tone' => $this->data['tone'] ?? 'navy',
            'title' => $this->data['title'] ?? '',
            'body' => $this->data['body'] ?? '',
            'url' => $this->data['url'] ?? null,
            'read' => $this->read_at !== null,
            'created_at' => $this->created_at?->toISOString(),
        ];
    }
}
