<?php

namespace App\Http\Resources;

use App\Enums\ContactSubject;
use App\Models\ContactMessage;
use App\Models\ContactMessageReply;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin ContactMessage */
class SystemContactMessageRowResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'email' => $this->email,
            'message' => $this->message,
            'is_applicant' => $this->user_id !== null,
            'is_listing_report' => $this->subject === ContactSubject::Listing,
            'job' => $this->jobPost === null ? null : ['id' => $this->jobPost->id, 'title' => $this->jobPost->job_title],
            'status' => $this->status->value,
            'created_at' => $this->created_at?->toISOString(),
            'can_reply' => $this->canBeAnswered(),
            'replies' => $this->replies->map(fn (ContactMessageReply $reply): array => [
                'id' => $reply->id, 'author' => $reply->user?->name, 'body' => $reply->body,
                'created_at' => $reply->created_at?->toISOString(),
            ])->all(),
        ];
    }
}
