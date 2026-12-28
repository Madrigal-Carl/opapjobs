<?php

namespace App\Services\Notification;

use App\Models\User;
use App\Notifications\InterviewReminderNotification;
use App\Notifications\JobPostClosingSoonNotification;
use App\Notifications\LicenceExpiryNotification;
use App\Notifications\UnverifiedLicencesNotification;
use App\Repositories\Notification\ReminderRepository;
use Illuminate\Support\Facades\Notification;

/** The scheduled reminders. Dates are Philippine time, since the app clock runs on UTC. */
class ReminderService
{
    public const CLOSING_DAYS = 3;

    /** Days before a licence runs out; -1 is the first day it is no longer valid. */
    public const LICENCE_DAYS = [30, 7, -1];

    public function __construct(private ReminderRepository $reminders) {}

    /** Every interview tomorrow: the applicant by email and bell, the poster and admin by bell. */
    public function interviewsTomorrow(): int
    {
        $tomorrow = now(config('app.local_timezone'))->addDay();
        $interviews = $this->reminders->interviewsBetween($tomorrow->copy()->startOfDay()->utc(), $tomorrow->copy()->endOfDay()->utc());

        foreach ($interviews as $interview) {
            $application = $interview->application;
            if (! $application->applicant->trashed() && $application->applicant->suspended_at === null) {
                $application->applicant->notify(new InterviewReminderNotification($interview, forApplicant: true));
            }
            Notification::send($application->jobPost->staffRecipients(), new InterviewReminderNotification($interview, forApplicant: false));
        }

        return $interviews->count();
    }

    public function postsClosingSoon(): int
    {
        $posts = $this->reminders->postsClosingOn(now(config('app.local_timezone'))->addDays(self::CLOSING_DAYS)->toDateString());

        foreach ($posts as $post) {
            Notification::send($post->staffRecipients(), new JobPostClosingSoonNotification($post));
        }

        return $posts->count();
    }

    public function licencesExpiring(): int
    {
        $count = 0;

        foreach (self::LICENCE_DAYS as $days) {
            foreach ($this->reminders->licencesExpiringOn(now(config('app.local_timezone'))->addDays($days)->toDateString()) as $agency) {
                Notification::send(User::activeSuperadmins(), new LicenceExpiryNotification($agency, $days));
                $count++;
            }
        }

        return $count;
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
