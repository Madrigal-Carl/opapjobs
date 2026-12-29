<?php

namespace App\Http\Requests\Dashboard;

use App\Support\AuditLogIndexFilters;
use App\Support\AuditLogWording;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class SystemAuditLogIndexRequest extends FormRequest
{
    public function getRedirectUrl(): string
    {
        return route('dashboard.system.audit-log');
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'q' => ['nullable', 'string', 'max:100'],
            'subject' => ['nullable', Rule::in(['all', ...array_keys(AuditLogWording::SUBJECTS)])],
            'action' => ['nullable', Rule::in(['all', ...array_keys(AuditLogWording::ACTION_GROUPS)])],
            'from' => ['nullable', 'date_format:Y-m-d'],
            'to' => ['nullable', 'date_format:Y-m-d'],
            'page' => ['nullable', 'integer', 'min:1'],
        ];
    }

    public function filters(): AuditLogIndexFilters
    {
        $values = $this->validated();

        return new AuditLogIndexFilters(
            q: $values['q'] ?? null,
            subject: $values['subject'] ?? 'all',
            action: $values['action'] ?? 'all',
            from: $values['from'] ?? null,
            to: $values['to'] ?? null,
            page: (int) ($values['page'] ?? 1),
        );
    }
}
