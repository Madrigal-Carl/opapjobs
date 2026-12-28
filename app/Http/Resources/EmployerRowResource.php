<?php

namespace App\Http\Resources;

use App\Models\Employer;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Employer */
class EmployerRowResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->employer_name,
            'location' => $this->employer_location,
            'license_number' => $this->employer_license_number,
            'open_jobs' => (int) $this->getAttribute('open_jobs_count'),
        ];
    }
}
