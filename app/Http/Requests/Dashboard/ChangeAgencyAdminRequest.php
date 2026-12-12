<?php

namespace App\Http\Requests\Dashboard;

use Illuminate\Foundation\Http\FormRequest;

class ChangeAgencyAdminRequest extends FormRequest
{
    /** @return array<string, mixed> */
    public function rules(): array
    {
        return ['user_id' => ['required', 'integer']];
    }
}
