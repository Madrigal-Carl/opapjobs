<?php

namespace App\Http\Requests\Dashboard;

use App\Enums\Pathway;
use App\Support\AgencyIndexFilters;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class SystemAgencyIndexRequest extends FormRequest
{
    public function getRedirectUrl(): string
    {
        return route('dashboard.system.agencies');
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'q' => ['nullable', 'string', 'max:100'],
            'pathway' => ['nullable', Rule::enum(Pathway::class)],
            'status' => ['nullable', Rule::in(AgencyIndexFilters::STATUSES)],
            'sort' => ['nullable', Rule::in(AgencyIndexFilters::SORTS)],
            'page' => ['nullable', 'integer', 'min:1'],
        ];
    }

    public function filters(): AgencyIndexFilters
    {
        return AgencyIndexFilters::fromRequest($this);
    }
}
