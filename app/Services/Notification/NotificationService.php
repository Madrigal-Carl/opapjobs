<?php

namespace App\Services\Notification;

use App\Models\User;
use App\Repositories\Notification\NotificationRepository;
use Illuminate\Notifications\DatabaseNotification;
use Illuminate\Pagination\CursorPaginator;

/** The bell: in-app copies of the notifications users are emailed, plus a few bell-only ones. */
class NotificationService
{
    /** How many the bell shows at once; "See more" loads the same number again. */
    public const PER_PAGE = 5;

    /** How long a notification is kept before the nightly clean-up deletes it. */
    public const KEEP_DAYS = 90;

    public function __construct(private NotificationRepository $notifications) {}

    /** @return CursorPaginator<int, DatabaseNotification> */
    public function page(User $user, bool $unreadOnly, ?string $cursor): CursorPaginator
    {
        return $this->notifications->page($user, $unreadOnly, $cursor, self::PER_PAGE);
    }

    public function unreadCount(User $user): int
    {
        return $this->notifications->unreadCount($user);
    }

    public function markRead(User $user, ?string $id): void
    {
        $id === null ? $this->notifications->markAllRead($user) : $this->notifications->markRead($user, $id);
    }

    public function pruneOld(): int
    {
        return $this->notifications->deleteOlderThan(self::KEEP_DAYS);
    }
}
