<?php

namespace App\Http\Resources;

use App\Models\JobPost;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin JobPost */
class SystemJobPostRowResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'job_title' => $this->job_title,
            'work_location' => $this->work_location,
            'job_order_number' => $this->job_order_number,
            'recruitment_type' => $this->recruitment_type->value,
            'salary_currency' => $this->salary_currency,
            'monthly_salary_min' => $this->monthly_salary_min,
            'monthly_salary_max' => $this->monthly_salary_max,
            'closing_date' => $this->closing_date?->toDateString(),
            'created_at' => $this->created_at?->toISOString(),
            'display_status' => $this->display_status->value,
            'status' => $this->status->value,
            'applications_count' => (int) $this->applications_count,
            'agency' => $this->agency === null ? null : [
                'id' => $this->agency->id, 'name' => $this->agency->agency_name, 'pathway' => $this->agency->pathway->value,
            ],
        ];
    }
}
