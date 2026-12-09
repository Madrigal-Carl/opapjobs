<?php

namespace App\Http\Resources;

use App\Enums\ApplicationStage;
use App\Enums\Permission;
use App\Models\ApplicationInterview;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin ApplicationInterview */
class InterviewRowResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $application = $this->application;
        $canManage = $request->user()?->can(Permission::ManageApplications->value) ?? false;

        return [
            ...(new ApplicationInterviewResource($this->resource))->toArray($request),
            'applicant_name' => $application->applicant->name,
            'job_title' => $application->jobPost->job_title,
            'job_order_number' => $application->jobPost->job_order_number,
            'can_reschedule' => $canManage && $application->stage === ApplicationStage::ForInterview,
        ];
    }
}
