<?php

namespace App\Http\Requests\Notification;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class NotificationIndexRequest extends FormRequest
{
    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'filter' => ['nullable', Rule::in(['all', 'unread'])],
            'cursor' => ['nullable', 'string', 'max:500'],
        ];
    }

    public function unreadOnly(): bool
    {
        return $this->validated('filter') === 'unread';
    }

    public function cursor(): ?string
    {
        return $this->validated('cursor');
    }
}
