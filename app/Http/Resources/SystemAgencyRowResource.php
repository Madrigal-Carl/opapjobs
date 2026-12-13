<?php

namespace App\Http\Resources;

use App\Models\Agency;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Agency */
class SystemAgencyRowResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->agency_name,
            'slug' => $this->slug,
            'city' => $this->headquarters_city,
            'pathway' => $this->pathway->value,
            'licence' => $this->dmw_license_number,
            'verified' => $this->verified_at !== null,
            'status' => $this->statusLabel(),
            // From the list query's withCount: agency-role accounts and non-archived posts.
            'staff' => (int) $this->getAttribute('seats_used'),
            'seats' => $this->agency_user_limit,
            'posts' => (int) $this->getAttribute('posts_count'),
            'rating' => ($average = $this->getAttribute('reviews_avg_rating')) === null ? null : round((float) $average, 1),
            'reviewCount' => (int) $this->getAttribute('reviews_count'),
            'logoUrl' => $this->logoUrl(),
            'createdAt' => $this->created_at?->toIso8601String(),
        ];
    }
}
