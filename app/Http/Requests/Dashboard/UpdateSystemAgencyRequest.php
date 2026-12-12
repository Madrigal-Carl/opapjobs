<?php

namespace App\Http\Requests\Dashboard;

class UpdateSystemAgencyRequest extends SystemAgencyFormRequest
{
    protected function ignoredAgencyId(): ?int
    {
        return (int) $this->route('agency');
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return $this->agencyRules();
    }
}
