<?php

namespace App\Http\Requests\Dashboard;

use App\Enums\InterviewStatus;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateInterviewStatusRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return true;
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'status' => ['required', Rule::enum(InterviewStatus::class)->only(InterviewStatus::manualOutcomes())],
            'reason' => ['nullable', 'required_if:status,cancelled', 'string', 'max:500'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'reason.required_if' => __('Enter why the interview is cancelled.'),
            'reason.max' => __('Keep the reason to 500 characters or fewer.'),
        ];
    }

    protected function prepareForValidation(): void
    {
        if (is_string($this->input('reason'))) {
            $this->merge(['reason' => trim($this->input('reason')) ?: null]);
        }
    }

    public function status(): InterviewStatus
    {
        return InterviewStatus::from($this->validated('status'));
    }

    /** Only cancellations keep a reason. */
    public function reason(): ?string
    {
        return $this->status() === InterviewStatus::Cancelled ? $this->validated('reason') : null;
    }
}
