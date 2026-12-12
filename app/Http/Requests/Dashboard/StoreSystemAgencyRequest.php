<?php

namespace App\Http\Requests\Dashboard;

use Illuminate\Validation\Rule;

class StoreSystemAgencyRequest extends SystemAgencyFormRequest
{
    protected function ignoredAgencyId(): ?int
    {
        return null;
    }

    protected function prepareForValidation(): void
    {
        if (is_string($this->input('admin_email'))) {
            $this->merge(['admin_email' => mb_strtolower(trim($this->input('admin_email')))]);
        }
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            ...$this->agencyRules(),
            'admin_name' => ['required', 'string', 'max:120'],
            // Archived accounts keep their email, so they block it too.
            'admin_email' => ['required', 'email', 'max:255', Rule::unique('users', 'email')],
            'licence_verified' => ['sometimes', 'boolean'],
            'active_on_create' => ['sometimes', 'boolean'],
        ];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return [...parent::messages(), 'admin_email.unique' => 'An account with this email already exists.'];
    }
}
