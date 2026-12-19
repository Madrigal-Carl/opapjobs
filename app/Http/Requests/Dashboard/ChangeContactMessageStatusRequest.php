<?php

namespace App\Http\Requests\Dashboard;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ChangeContactMessageStatusRequest extends FormRequest
{
    /** `open` is sent when the superadmin views a message, so a new one stops counting as unread. */
    public const ACTIONS = ['open', 'resolve', 'reopen'];

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'action' => ['required', Rule::in(self::ACTIONS)],
        ];
    }
}
