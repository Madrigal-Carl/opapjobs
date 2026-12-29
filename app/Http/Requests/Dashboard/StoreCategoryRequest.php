<?php

namespace App\Http\Requests\Dashboard;

use App\Enums\Pathway;
use Illuminate\Validation\Rule;

class StoreCategoryRequest extends SaveCategoryNameRequest
{
    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [...parent::rules(), 'pathway' => ['required', Rule::enum(Pathway::class)]];
    }

    public function pathway(): Pathway
    {
        return Pathway::from($this->validated('pathway'));
    }
}
