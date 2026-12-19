<?php

namespace App\Http\Requests\Dashboard;

use App\Support\ContactMessageIndexFilters;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class SystemContactMessageIndexRequest extends FormRequest
{
    public function getRedirectUrl(): string
    {
        return route('dashboard.system.contact-messages');
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'q' => ['nullable', 'string', 'max:100'],
            'status' => ['nullable', Rule::in(ContactMessageIndexFilters::STATUSES)],
            'sort' => ['nullable', Rule::in(ContactMessageIndexFilters::SORTS)],
            'page' => ['nullable', 'integer', 'min:1'],
        ];
    }

    public function filters(): ContactMessageIndexFilters
    {
        return ContactMessageIndexFilters::fromRequest($this);
    }
}
