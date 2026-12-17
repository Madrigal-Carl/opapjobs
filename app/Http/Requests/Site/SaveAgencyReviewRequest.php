<?php

namespace App\Http\Requests\Site;

use App\Http\Requests\Site\Concerns\AuthorizesApplicant;
use Illuminate\Foundation\Http\FormRequest;

class SaveAgencyReviewRequest extends FormRequest
{
    use AuthorizesApplicant;

    /** @return array<string, list<string>> */
    public function rules(): array
    {
        return [
            'rating' => ['required', 'integer', 'between:1,5'],
            'comment' => ['required', 'string', 'max:1000'],
        ];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return [
            'rating' => __('Choose from 1 to 5 stars.'),
            'comment.required' => __('Write a few words about your experience.'),
            'comment.max' => __('Keep your review to 1,000 characters or fewer.'),
        ];
    }
}
