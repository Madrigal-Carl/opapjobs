<?php

namespace App\Actions\Notification;

use App\Models\User;
use App\Services\Notification\NotificationService;
use Illuminate\Notifications\DatabaseNotification;
use Illuminate\Pagination\CursorPaginator;

class ListNotificationsAction
{
    public function __construct(private NotificationService $service) {}

    /** @return CursorPaginator<int, DatabaseNotification> */
    public function execute(User $user, bool $unreadOnly, ?string $cursor): CursorPaginator
    {
        return $this->service->page($user, $unreadOnly, $cursor);
    }

    /** The count on the bell. */
    public function unreadCount(User $user): int
    {
        return $this->service->unreadCount($user);
    }
}
