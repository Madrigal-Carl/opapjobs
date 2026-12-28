<?php

namespace App\Http\Resources\Site;

use App\Enums\JobPostDisplayStatus;
use App\Enums\JobPostStatus;
use App\Models\JobPost;
use Carbon\CarbonImmutable;
use Illuminate\Http\Request;

/**
 * A row on My Jobs: the public card plus whether the job post still takes
 * applications, and the applicant's own application stage or saved date.
 *
 * @mixin JobPost
 */
class ApplicantJobPostResource extends PublicJobPostCardResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $stage = $this->getAttribute('application_stage');
        $appliedAt = $this->getAttribute('application_submitted_at');
        $savedAt = $this->getAttribute('saved_at');
        // The same rule the job profile uses to open a post the applicant applied to.
        $isViewable = $this->status !== JobPostStatus::Archived && $this->agency->statusLabel() === 'active';

        $interview = $this->relationLoaded('bookedInterview') ? $this->getRelation('bookedInterview') : null;

        return [
            ...parent::toArray($request),
            'displayStatus' => $this->display_status->value,
            'isAcceptingApplications' => $isViewable && $this->display_status === JobPostDisplayStatus::Active,
            'isViewable' => $isViewable,
            'applicationStage' => is_string($stage) ? $stage : null,
            'appliedAt' => $appliedAt === null ? null : CarbonImmutable::parse($appliedAt)->toISOString(),
            'interview' => $interview === null ? null : [
                'id' => $interview->id,
                'scheduledAt' => $interview->scheduled_at->toISOString(),
                'timezone' => $interview->timezone,
                'durationMinutes' => $interview->duration_minutes,
                'mode' => $interview->mode->value,
                'location' => $interview->location,
                'meetingLink' => $interview->meeting_link,
                'interviewerName' => $interview->interviewer_name,
                'contact' => implode(' · ', array_filter([$interview->contact_person_name, $interview->contact_phone])),
                'notes' => $interview->notes,
                'reply' => $interview->applicant_reply?->value,
                'replyNote' => $interview->applicant_reply_note,
                'canReply' => $interview->canBeAnswered(),
            ],
            'savedAt' => $savedAt === null ? null : CarbonImmutable::parse($savedAt)->toISOString(),
        ];
    }
}
