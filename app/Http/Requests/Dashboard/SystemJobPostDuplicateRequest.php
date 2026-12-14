<?php

namespace App\Http\Requests\Dashboard;

use Illuminate\Contracts\Validation\ValidationRule;

/** The console's duplicate check: the agency is picked on the form, not taken from the signed-in user. */
class SystemJobPostDuplicateRequest extends JobPostDuplicateRequest
{
    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            ...parent::rules(),
            'agency_id' => ['nullable', 'required_without:exclude_job_post_id', 'integer', 'min:1'],
        ];
    }

    public function agencyId(): ?int
    {
        return $this->input('agency_id') === null ? null : $this->integer('agency_id');
    }
}
