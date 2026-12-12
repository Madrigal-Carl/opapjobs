<?php

namespace App\Http\Requests\Dashboard;

use App\Enums\Availability;
use App\Support\ApplicantIndexFilters;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ApplicantIndexRequest extends FormRequest
{
    public function getRedirectUrl(): string
    {
        return route('dashboard.applicants');
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'q' => ['nullable', 'string', 'max:100'],
            'availability' => ['nullable', Rule::enum(Availability::class)],
            'sort' => ['nullable', 'in:experience,name,saved'],
            'page' => ['nullable', 'integer', 'min:1'],
        ];
    }

    public function filters(): ApplicantIndexFilters
    {
        return ApplicantIndexFilters::fromRequest($this);
    }
}
