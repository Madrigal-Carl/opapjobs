<?php

namespace App\Http\Requests\Dashboard;

use App\Enums\Pathway;
use App\Support\SystemJobPostIndexFilters;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class SystemJobPostIndexRequest extends FormRequest
{
    public function getRedirectUrl(): string
    {
        return route('dashboard.system.job-posts');
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'q' => ['nullable', 'string', 'max:100'],
            'status' => ['nullable', Rule::in(SystemJobPostIndexFilters::STATUSES)],
            'agency' => ['nullable', 'integer', 'min:1'],
            'pathway' => ['nullable', Rule::enum(Pathway::class)],
            'sort' => ['nullable', Rule::in(SystemJobPostIndexFilters::SORTS)],
            'page' => ['nullable', 'integer', 'min:1'],
        ];
    }

    public function filters(): SystemJobPostIndexFilters
    {
        return SystemJobPostIndexFilters::fromRequest($this);
    }
}
