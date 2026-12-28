<?php

namespace App\Actions\Notification;

use App\Services\Notification\NotificationService;
use App\Services\Notification\ReminderService;

/** What the scheduler runs; see routes/console.php. */
class SendRemindersAction
{
    public function __construct(private ReminderService $reminders, private NotificationService $notifications) {}

    public function interviewsTomorrow(): int
    {
        return $this->reminders->interviewsTomorrow();
    }

    public function postsClosingSoon(): int
    {
        return $this->reminders->postsClosingSoon();
    }

    public function licencesExpiring(): int
    {
        return $this->reminders->licencesExpiring();
    }

    public function unverifiedLicences(): int
    {
        return $this->reminders->unverifiedLicences();
    }

    public function pruneNotifications(): int
    {
        return $this->notifications->pruneOld();
    }
}
