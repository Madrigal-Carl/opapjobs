<?php

namespace App\Http\Resources;

use App\Enums\InterviewStatus;
use App\Enums\Permission;
use App\Models\ApplicationInterview;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin ApplicationInterview */
class ApplicationInterviewResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $canManage = $request->user()?->can(Permission::ManageApplications->value) ?? false;

        return [
            'id' => $this->id,
            'application_id' => $this->application_id,
            'scheduled_at' => $this->scheduled_at->toISOString(),
            'timezone' => $this->timezone,
            'duration_minutes' => $this->duration_minutes,
            'mode' => $this->mode->value,
            'location' => $this->location,
            'meeting_link' => $this->meeting_link,
            'interviewer_name' => $this->interviewer_name,
            'contact_person_name' => $this->contact_person_name,
            'contact_phone' => $this->contact_phone,
            'notes' => $this->notes,
            'cancellation_reason' => $this->cancellation_reason,
            'status' => $this->status->value,
            'applicant_reply' => $this->applicant_reply?->value,
            'applicant_reply_note' => $this->applicant_reply_note,
            'can_update' => $canManage && $this->status === InterviewStatus::Scheduled,
        ];
    }
}
