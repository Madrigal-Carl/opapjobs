<?php

namespace App\Http\Requests\Dashboard;

use App\Enums\InterviewMode;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Carbon;
use Illuminate\Validation\Rule;

/**
 * @phpstan-type InterviewData array{scheduled_at: Carbon, timezone: string, duration_minutes: ?int, mode: string, location: ?string, meeting_link: ?string, interviewer_name: ?string, contact_person_name: ?string, contact_phone: ?string, notes: ?string}
 */
class ScheduleInterviewRequest extends FormRequest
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
            'scheduled_at' => ['required', 'date', 'after:now'],
            'timezone' => ['required', 'string', 'timezone:all'],
            'duration_minutes' => ['nullable', 'integer', 'min:15', 'max:480'],
            'mode' => ['required', Rule::enum(InterviewMode::class)],
            'location' => ['nullable', 'required_if:mode,'.InterviewMode::InPerson->value, 'string', 'max:255'],
            'meeting_link' => ['nullable', 'required_if:mode,'.InterviewMode::Online->value, 'url:http,https', 'max:2048'],
            'interviewer_name' => ['nullable', 'string', 'max:255'],
            'contact_person_name' => ['nullable', 'string', 'max:255'],
            'contact_phone' => ['nullable', 'string', 'max:32', 'regex:/^\+?[0-9\s().-]{7,32}$/'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'scheduled_at.required' => __('Choose the interview date and time.'),
            'scheduled_at.after' => __('Choose a date and time in the future.'),
            'location.required_if' => __('Enter where the interview will take place.'),
            'meeting_link.required_if' => __('Enter the meeting link for the online interview.'),
            'meeting_link.url' => __('Enter a valid meeting link, starting with https://.'),
            'contact_phone.regex' => __('Enter a valid phone number.'),
        ];
    }

    protected function prepareForValidation(): void
    {
        $trimmed = [];
        foreach (['location', 'meeting_link', 'interviewer_name', 'contact_person_name', 'contact_phone', 'notes'] as $field) {
            $value = $this->input($field);
            if (is_string($value)) {
                $trimmed[$field] = trim($value) === '' ? null : trim($value);
            }
        }
        $this->merge($trimmed);
    }

    /** @return InterviewData */
    public function interview(): array
    {
        /** @var array{scheduled_at: string, timezone: string, duration_minutes?: int|string|null, mode: string, location?: ?string, meeting_link?: ?string, interviewer_name?: ?string, contact_person_name?: ?string, contact_phone?: ?string, notes?: ?string} $values */
        $values = $this->validated();
        $mode = InterviewMode::from($values['mode']);

        return [
            'scheduled_at' => Carbon::parse($values['scheduled_at'])->utc(),
            'timezone' => $values['timezone'],
            'duration_minutes' => isset($values['duration_minutes']) ? (int) $values['duration_minutes'] : null,
            'mode' => $mode->value,
            // Only the field that matches the mode is kept, so a switched mode leaves nothing stale behind.
            'location' => $mode === InterviewMode::InPerson ? ($values['location'] ?? null) : null,
            'meeting_link' => $mode === InterviewMode::Online ? ($values['meeting_link'] ?? null) : null,
            'interviewer_name' => $values['interviewer_name'] ?? null,
            'contact_person_name' => $values['contact_person_name'] ?? null,
            'contact_phone' => $values['contact_phone'] ?? null,
            'notes' => $values['notes'] ?? null,
        ];
    }
}
