<?php

namespace App\Http\Resources;

use App\Enums\Permission;
use App\Models\ApplicantSkill;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Str;

/**
 * One row of the agency Applicants directory.
 *
 * @mixin User
 */
class ApplicantRowResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $profile = $this->applicantProfile;

        return [
            'id' => $this->id,
            'name' => $this->name,
            'initials' => Str::of($this->name)->explode(' ')->filter()->take(2)
                ->map(fn (string $part): string => Str::upper(Str::substr($part, 0, 1)))->implode(''),
            'headline' => $profile?->headline,
            'location' => $profile?->current_location,
            'pathway' => $profile?->preferred_pathway?->value,
            'availability' => $profile?->availability?->value,
            'experience_months' => $profile?->experienceMonths() ?? 0,
            'skills' => $this->skills->take(3)->map(fn (ApplicantSkill $skill): string => $skill->skill_name)->values()->all(),
            'email' => $this->when($request->user()?->can(Permission::ViewSystemOverview->value) === true, $this->email),
            // From the directory query's withExists: saved by the signed-in staff member.
            'is_saved' => (bool) $this->getAttribute('is_saved'),
        ];
    }
}
