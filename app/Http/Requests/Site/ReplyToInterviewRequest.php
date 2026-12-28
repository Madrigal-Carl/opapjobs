<?php

namespace App\Http\Requests\Site;

use App\Enums\InterviewReply;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ReplyToInterviewRequest extends FormRequest
{
    /** @return array<string, list<mixed>> */
    public function rules(): array
    {
        return [
            'reply' => ['required', Rule::enum(InterviewReply::class)],
            // The agency can only offer another time when it knows which ones work.
            'note' => ['nullable', 'required_if:reply,'.InterviewReply::MoveRequested->value, 'string', 'max:500'],
        ];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return [
            'note.required_if' => __('Tell the agency which days and times work for you.'),
            'note.max' => __('Keep your note to 500 characters or fewer.'),
        ];
    }
}
