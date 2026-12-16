<?php

namespace App\Http\Requests\Dashboard;

use App\Data\Account\StoreAccountData;
use App\Enums\DataScope;
use App\Enums\Role;
use App\Support\DataScopeResolver;
use Illuminate\Validation\Rule;

class StoreAccountRequest extends AccountFormRequest
{
    /** @return array<string, mixed> */
    public function rules(): array
    {
        if (DataScopeResolver::for($this->user()) !== DataScope::All) {
            return parent::rules();
        }

        return [
            ...parent::rules(),
            'role' => ['required', Rule::in(Role::seatHolders())],
            'agency_id' => ['required', 'integer', Rule::exists('agencies', 'id')->whereNull('deleted_at')],
        ];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return [
            ...parent::messages(),
            'role' => __('Choose Agency admin or Agency staff.'),
            'agency_id' => __('Choose the agency this account is for.'),
        ];
    }

    public function toDto(): StoreAccountData
    {
        $data = $this->validated();

        return new StoreAccountData(
            name: (string) $data['name'],
            email: (string) $data['email'],
            phone: $data['phone'] ?? null,
            notes: $data['notes'] ?? null,
            ipAddress: $this->ip() ?? '0.0.0.0',
            role: isset($data['role']) ? Role::from($data['role']) : null,
            agencyId: isset($data['agency_id']) ? (int) $data['agency_id'] : null,
        );
    }
}
