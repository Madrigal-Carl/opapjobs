<?php

namespace App\Services\Notification;

use App\Models\User;
use App\Notifications\InterviewReminderNotification;
use App\Notifications\JobPostClosingSoonNotification;
use App\Notifications\UnverifiedLicencesNotification;
use App\Repositories\Notification\ReminderRepository;
use Illuminate\Support\Facades\Notification;

/** The scheduled reminders. Dates are Philippine time, since the app clock runs on UTC. */
class ReminderService
{
    public const TIMEZONE = 'Asia/Manila';

    public const CLOSING_DAYS = 3;

    public function __construct(private ReminderRepository $reminders) {}

    /** Every interview tomorrow: the applicant by email and bell, the poster and admin by bell. */
    public function interviewsTomorrow(): int
    {
        $tomorrow = now(self::TIMEZONE)->addDay();
        $interviews = $this->reminders->interviewsBetween($tomorrow->copy()->startOfDay(), $tomorrow->copy()->endOfDay());

        foreach ($interviews as $interview) {
            $application = $interview->application;
            $application->applicant?->notify(new InterviewReminderNotification($interview, forApplicant: true));
            Notification::send($application->jobPost->staffRecipients(), new InterviewReminderNotification($interview, forApplicant: false));
        }

        return $interviews->count();
    }

    public function postsClosingSoon(): int
    {
        $posts = $this->reminders->postsClosingOn(now(self::TIMEZONE)->addDays(self::CLOSING_DAYS)->toDateString());

        foreach ($posts as $post) {
            Notification::send($post->staffRecipients(), new JobPostClosingSoonNotification($post));
        }

        return $posts->count();
    }

    public function unverifiedLicences(): int
    {
        $count = $this->reminders->unverifiedAgencyCount();

        if ($count > 0) {
            Notification::send(User::activeSuperadmins(), new UnverifiedLicencesNotification($count));
        }

        return $count;
    }
}
