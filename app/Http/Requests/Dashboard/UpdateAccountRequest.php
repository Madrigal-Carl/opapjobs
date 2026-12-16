<?php

namespace App\Http\Requests\Dashboard;

use App\Data\Account\UpdateAccountData;

class UpdateAccountRequest extends AccountFormRequest
{
    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [...parent::rules(), 'reset_password' => ['sometimes', 'boolean']];
    }

    public function toDto(): UpdateAccountData
    {
        $data = $this->validated();

        return new UpdateAccountData(
            name: (string) $data['name'],
            email: (string) $data['email'],
            phone: $data['phone'] ?? null,
            notes: $data['notes'] ?? null,
            ipAddress: $this->ip() ?? '0.0.0.0',
            resetPassword: $this->boolean('reset_password'),
        );
    }
}
