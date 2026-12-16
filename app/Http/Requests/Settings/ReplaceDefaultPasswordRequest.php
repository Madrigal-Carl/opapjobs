<?php

namespace App\Http\Requests\Settings;

use App\Concerns\PasswordValidationRules;
use Illuminate\Foundation\Http\FormRequest;

class ReplaceDefaultPasswordRequest extends FormRequest
{
    use PasswordValidationRules;

    public function authorize(): bool
    {
        return $this->user()->must_change_password;
    }

    /** @return array<string, array<mixed>> */
    public function rules(): array
    {
        return ['password' => $this->passwordRules()];
    }
}
