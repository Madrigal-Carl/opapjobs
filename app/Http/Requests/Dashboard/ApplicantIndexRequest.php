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
        return $this->url();
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'q' => ['nullable', 'string', 'max:100'],
            'availability' => ['nullable', Rule::enum(Availability::class)],
            'sort' => ['nullable', 'in:experience,name,saved'],
            'status' => ['nullable', 'in:hidden,suspended,unverified'],
            'page' => ['nullable', 'integer', 'min:1'],
        ];
    }

    public function filters(): ApplicantIndexFilters
    {
        return ApplicantIndexFilters::fromRequest($this);
    }
}
