<?php

namespace App\Http\Requests\Dashboard;

use Illuminate\Foundation\Http\FormRequest;

class UpdateSystemReviewRequest extends FormRequest
{
    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'rating' => ['required', 'integer', 'between:1,5'],
            'review_text' => ['nullable', 'string', 'max:1000'],
            'reason' => ['required', 'string', 'max:500'],
            'notify' => ['boolean'],
        ];
    }

    public function reviewText(): ?string
    {
        $text = trim((string) $this->validated('review_text'));

        return $text === '' ? null : $text;
    }
}
