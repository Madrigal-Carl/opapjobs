<?php

namespace App\Http\Requests\Dashboard;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Validation\Rule;

/** The agency post-a-job rules, plus the agency the superadmin is posting for. */
class StoreSystemJobPostRequest extends StoreJobPostRequest
{
    /** @return array<string, ValidationRule|array<mixed>|string> */
    public function rules(): array
    {
        return [
            ...parent::rules(),
            'agency_id' => ['required', 'integer', Rule::exists('agencies', 'id')->whereNull('deleted_at')->whereNull('suspended_at')],
        ];
    }
}
