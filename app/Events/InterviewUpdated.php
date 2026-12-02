<?php

namespace App\Events;

use App\Enums\InterviewStatus;
use App\Models\ApplicationInterview;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

/**
 * An interview the applicant should hear about changed. For a reschedule the interview is the new
 * slot. The status is carried explicitly: by the time a queued listener runs, the row may have moved on.
 */
class InterviewUpdated
{
    use Dispatchable, SerializesModels;

    public function __construct(public ApplicationInterview $interview, public InterviewStatus $status) {}
}
