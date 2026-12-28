<?php

namespace App\Http\Requests\Dashboard;

use App\Enums\Pathway;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Http\UploadedFile;
use Illuminate\Validation\Rule;

/** The agency fields Add agency and Edit share. Unique checks include archived agencies. */
abstract class SystemAgencyFormRequest extends FormRequest
{
    /** The columns this form writes, in table order (audit rows list changes in this order). */
    public const COLUMNS = [
        'agency_name', 'slug', 'pathway', 'dmw_license_number', 'licence_expires_on', 'agency_size', 'headquarters_city', 'about',
        'year_established', 'public_phone', 'public_email', 'public_address', 'facebook_url', 'instagram_url',
        'x_url', 'website_url', 'agency_user_limit',
    ];

    abstract protected function ignoredAgencyId(): ?int;

    /** @return array<string, mixed> */
    protected function agencyRules(): array
    {
        $ignore = $this->ignoredAgencyId();

        return [
            'agency_name' => ['required', 'string', 'max:160'],
            // Matches the public agency/{slug} route constraint, so every saved slug has a working page.
            'slug' => ['required', 'string', 'max:80', 'regex:/^[a-z0-9]+(?:-[a-z0-9]+)*$/', Rule::unique('agencies', 'slug')->ignore($ignore)],
            'pathway' => ['required', Rule::enum(Pathway::class)],
            'dmw_license_number' => ['required', 'string', 'max:60', Rule::unique('agencies', 'dmw_license_number')->ignore($ignore)],
            'licence_expires_on' => ['nullable', 'date_format:Y-m-d'],
            'headquarters_city' => ['required', 'string', 'max:120'],
            'year_established' => ['nullable', 'integer', 'min:1900', 'max:'.now()->year],
            'agency_size' => ['nullable', 'string', 'max:60'],
            'public_email' => ['nullable', 'email', 'max:255'],
            'public_phone' => ['nullable', 'string', 'max:30'],
            'public_address' => ['nullable', 'string', 'max:255'],
            'website_url' => ['nullable', 'url', 'max:255'],
            'facebook_url' => ['nullable', 'url', 'max:255'],
            'instagram_url' => ['nullable', 'url', 'max:255'],
            'x_url' => ['nullable', 'url', 'max:255'],
            'about' => ['nullable', 'string', 'max:20000'],
            'agency_user_limit' => ['required', 'integer', 'min:0', 'max:500'],
            'logo' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
        ];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return [
            'slug.unique' => 'Another agency already uses this slug.',
            'slug.regex' => 'Use lowercase letters, numbers and single hyphens, e.g. kalinaw-staffing.',
            'dmw_license_number.unique' => 'Another agency already holds this licence.',
        ];
    }

    /**
     * Trimmed column values; blank optional text becomes null.
     *
     * @return array<string, mixed>
     */
    public function agencyAttributes(): array
    {
        $validated = $this->validated();

        return collect(self::COLUMNS)->mapWithKeys(function (string $column) use ($validated): array {
            $value = $validated[$column] ?? null;
            $value = is_string($value) ? trim($value) : $value;

            return [$column => $value === '' ? null : $value];
        })->all();
    }

    public function logo(): ?UploadedFile
    {
        $file = $this->file('logo');

        return $file instanceof UploadedFile ? $file : null;
    }
}
