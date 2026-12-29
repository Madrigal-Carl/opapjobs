<?php

namespace App\Http\Requests\Dashboard;

use Carbon\CarbonImmutable;
use Closure;
use Illuminate\Foundation\Http\FormRequest;

class SaveSiteNoticeRequest extends FormRequest
{
    /** @return array<string, list<mixed>> */
    public function rules(): array
    {
        return [
            'message' => ['required', 'string', 'max:200'],
            // As typed in the form: Manila time, without a zone.
            'until' => ['bail', 'required', 'date_format:Y-m-d\TH:i', function (string $attribute, string $value, Closure $fail): void {
                if (! $this->until($value)->betweenExcluded(now(), now()->addDays(31))) {
                    $fail(__('Choose a time in the next 30 days.'));
                }
            }],
        ];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return ['message.required' => __('Write the notice first.'), 'until' => __('Choose when the notice ends.')];
    }

    public function until(?string $value = null): CarbonImmutable
    {
        return CarbonImmutable::parse($value ?? $this->validated('until'), config('app.local_timezone'))->utc();
    }
}
