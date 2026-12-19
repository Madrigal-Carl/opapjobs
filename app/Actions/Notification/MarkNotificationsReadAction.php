<?php

namespace App\Actions\Notification;

use App\Models\User;
use App\Services\Notification\NotificationService;

class MarkNotificationsReadAction
{
    public function __construct(private NotificationService $service) {}

    /** Marks one notification read, or all of them when `$id` is null. */
    public function execute(User $user, ?string $id = null): void
    {
        $this->service->markRead($user, $id);
    }
}
