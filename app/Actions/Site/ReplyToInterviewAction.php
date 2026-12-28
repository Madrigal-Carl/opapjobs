<?php

namespace App\Actions\Site;

use App\Enums\InterviewReply;
use App\Models\User;
use App\Services\Application\ApplicationService;
use Illuminate\Support\Facades\DB;

class ReplyToInterviewAction
{
    public function __construct(private ApplicationService $service) {}

    public function execute(User $applicant, int $interviewId, InterviewReply $reply, ?string $note, string $ipAddress): void
    {
        DB::transaction(fn () => $this->service->replyToInterview($applicant, $interviewId, $reply, $note, $ipAddress));
    }
}
