<?php

namespace App\Repositories\Notification;

use App\Models\User;
use Illuminate\Notifications\DatabaseNotification;
use Illuminate\Pagination\CursorPaginator;

class NotificationRepository
{
    /**
     * Newest first, one page at a time: "See more" passes the cursor of the last page.
     *
     * @return CursorPaginator<int, DatabaseNotification>
     */
    public function page(User $user, bool $unreadOnly, ?string $cursor, int $perPage): CursorPaginator
    {
        return $user->notifications()->getQuery()
            ->reorder()
            ->when($unreadOnly, fn ($query) => $query->whereNull('read_at'))
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->cursorPaginate($perPage, ['*'], 'cursor', $cursor);
    }

    public function unreadCount(User $user): int
    {
        return $user->unreadNotifications()->count();
    }

    /** Marks one of the user's own notifications read; another user's id changes nothing. */
    public function markRead(User $user, string $id): void
    {
        $user->unreadNotifications()->whereKey($id)->update(['read_at' => now()]);
    }

    public function markAllRead(User $user): void
    {
        $user->unreadNotifications()->update(['read_at' => now()]);
    }

    /** @return int how many were deleted */
    public function deleteOlderThan(int $days): int
    {
        return DatabaseNotification::query()->where('created_at', '<', now()->subDays($days))->delete();
    }
}
