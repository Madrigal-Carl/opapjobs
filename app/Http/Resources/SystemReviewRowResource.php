<?php

namespace App\Http\Resources;

use App\Models\AgencyReview;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin AgencyReview */
class SystemReviewRowResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'rating' => $this->rating,
            'review_text' => $this->review_text,
            'created_at' => $this->created_at?->toISOString(),
            'status' => $this->trashed() ? 'archived' : ($this->hidden_at !== null ? 'hidden' : 'live'),
            'edited_at' => $this->edited_at?->toISOString(),
            'edited_by' => $this->editedBy === null ? null : ['name' => $this->editedBy->name],
            'hidden_at' => $this->hidden_at?->toISOString(),
            'hidden_by' => $this->hiddenBy === null ? null : ['name' => $this->hiddenBy->name],
            'hidden_reason' => $this->hidden_reason,
            'reviewer' => $this->applicant === null ? null : [
                'id' => $this->applicant->id, 'name' => $this->applicant->name, 'email' => $this->applicant->email,
                'has_profile' => $this->applicant->suspended_at === null && (bool) $this->applicant->getAttribute('shows_profile'),
            ],
            'agency' => $this->agency === null ? null : [
                'id' => $this->agency->id, 'name' => $this->agency->agency_name, 'city' => $this->agency->headquarters_city,
            ],
            'agency_live' => ['count' => (int) $this->getAttribute('agency_live_count'), 'rating_sum' => (int) $this->getAttribute('agency_live_rating_sum')],
        ];
    }
}
