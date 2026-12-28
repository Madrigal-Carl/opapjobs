<?php

namespace App\Events;

use App\Enums\InterviewReply;
use App\Models\ApplicationInterview;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

/** The applicant confirmed, declined or asked to move an interview. The reply is carried because they can change it. */
class InterviewReplied
{
    use Dispatchable, SerializesModels;

    public function __construct(public ApplicationInterview $interview, public InterviewReply $reply, public ?string $note) {}
}
