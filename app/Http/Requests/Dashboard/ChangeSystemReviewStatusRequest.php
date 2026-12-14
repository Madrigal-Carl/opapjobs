<?php

namespace App\Http\Requests\Dashboard;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ChangeSystemReviewStatusRequest extends FormRequest
{
    public const ACTIONS = ['hide', 'unhide', 'archive', 'restore'];

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'action' => ['required', Rule::in(self::ACTIONS)],
            'reason' => ['nullable', 'required_if:action,hide', 'string', 'max:500'],
        ];
    }
}
