<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;

/** The staff row plus the Agency the interview belongs to. */
class SystemInterviewRowResource extends InterviewRowResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $agency = $this->application->jobPost->agency;

        return [
            ...parent::toArray($request),
            'agency' => $agency === null ? null : ['id' => $agency->id, 'name' => $agency->agency_name],
        ];
    }
}
