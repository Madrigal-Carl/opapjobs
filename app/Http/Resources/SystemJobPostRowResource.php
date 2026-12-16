<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;

/** The staff row plus the Agency the post belongs to. */
class SystemJobPostRowResource extends JobPostRowResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            ...parent::toArray($request),
            'agency' => $this->agency === null ? null : ['id' => $this->agency->id, 'name' => $this->agency->agency_name],
        ];
    }
}
