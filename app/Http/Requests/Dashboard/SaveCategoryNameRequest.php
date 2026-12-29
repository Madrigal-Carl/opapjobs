<?php

namespace App\Http\Requests\Dashboard;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Str;

/** The name of a category or subcategory, when it is added or renamed. */
class SaveCategoryNameRequest extends FormRequest
{
    protected function prepareForValidation(): void
    {
        if (is_string($this->input('name'))) {
            $this->merge(['name' => Str::squish($this->input('name'))]);
        }
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return ['name' => ['required', 'string', 'max:255']];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return [
            'name.required' => __('Enter a name.'),
            'name.max' => __('Keep this to 255 characters or fewer.'),
        ];
    }

    public function name(): string
    {
        return $this->validated('name');
    }
}
