<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;

/** The staff row plus the Agency the application belongs to. */
class SystemApplicationRowResource extends ApplicationRowResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $agency = $this->jobPost->agency;

        return [
            ...parent::toArray($request),
            'agency' => $agency === null ? null : ['id' => $agency->id, 'name' => $agency->agency_name],
        ];
    }
}
