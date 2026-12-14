<?php

namespace App\Http\Requests\Dashboard;

use App\Support\ReviewIndexFilters;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class SystemReviewIndexRequest extends FormRequest
{
    public function getRedirectUrl(): string
    {
        return route('dashboard.system.reviews');
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'q' => ['nullable', 'string', 'max:100'],
            'agency' => ['nullable', 'integer', 'min:1'],
            'rating' => ['nullable', 'integer', 'between:1,5'],
            'status' => ['nullable', Rule::in(ReviewIndexFilters::STATUSES)],
            'sort' => ['nullable', Rule::in(ReviewIndexFilters::SORTS)],
            'page' => ['nullable', 'integer', 'min:1'],
        ];
    }

    public function filters(): ReviewIndexFilters
    {
        return ReviewIndexFilters::fromRequest($this);
    }
}
