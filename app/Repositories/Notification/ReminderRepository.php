<?php

namespace App\Repositories\Notification;

use App\Enums\InterviewStatus;
use App\Models\Agency;
use App\Models\ApplicationInterview;
use App\Models\JobPost;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Collection;

/** Reads for the scheduled reminders. */
class ReminderRepository
{
    /**
     * Interviews still scheduled to start between the two times.
     *
     * @return Collection<int, ApplicationInterview>
     */
    public function interviewsBetween(CarbonInterface $from, CarbonInterface $to): Collection
    {
        return ApplicationInterview::query()
            ->where('status', InterviewStatus::Scheduled->value)
            ->whereBetween('scheduled_at', [$from, $to])
            ->with(['application.applicant', 'application.jobPost.agency.adminUser', 'application.jobPost.poster'])
            ->get();
    }

    /**
     * Open job posts that close on this date.
     *
     * @return Collection<int, JobPost>
     */
    public function postsClosingOn(string $date): Collection
    {
        return JobPost::query()->active()->whereDate('closing_date', $date)
            ->with(['agency.adminUser', 'poster'])
            ->get();
    }

    public function unverifiedAgencyCount(): int
    {
        return Agency::query()->whereNull('verified_at')->whereNull('suspended_at')->count();
    }
}
