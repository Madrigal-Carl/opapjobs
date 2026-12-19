<?php

namespace App\Http\Requests\Dashboard;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Http\UploadedFile;

/** The fields an agency admin can change on their own agency. Name, licence, pathway and seats stay with OPAP. */
class UpdateAgencyProfileRequest extends FormRequest
{
    /** The columns this form writes, in table order (audit rows list changes in this order). */
    public const COLUMNS = [
        'agency_size', 'headquarters_city', 'about', 'year_established', 'public_phone', 'public_email',
        'public_address', 'facebook_url', 'instagram_url', 'x_url', 'website_url',
    ];

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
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
            'about' => ['nullable', 'string', 'max:2000'],
            'logo' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
            'remove_logo' => ['boolean'],
        ];
    }

    /**
     * Trimmed column values; blank optional text becomes null.
     *
     * @return array<string, mixed>
     */
    public function profileAttributes(): array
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

    public function removeLogo(): bool
    {
        return $this->boolean('remove_logo');
    }
}
