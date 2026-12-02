<?php

namespace App\Http\Requests\Dashboard;

use App\Enums\InterviewSort;
use App\Enums\InterviewStatus;
use App\Support\InterviewIndexFilters;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class InterviewIndexRequest extends FormRequest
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
            'page' => ['sometimes', 'required', 'integer', 'min:1'],
            'per_page' => ['sometimes', 'required', 'integer', Rule::in([10, 25, 50])],
            'q' => ['nullable', 'string', 'max:100'],
            'status' => ['nullable', Rule::enum(InterviewStatus::class)],
            'sort' => ['sometimes', 'required', Rule::enum(InterviewSort::class)],
        ];
    }

    protected function prepareForValidation(): void
    {
        $q = $this->input('q');

        if (is_string($q)) {
            $q = trim($q);
            $this->merge(['q' => $q === '' ? null : $q]);
        }
    }

    public function filters(): InterviewIndexFilters
    {
        /** @var array{q?: ?string, status?: ?string, sort?: string, per_page?: int|string, page?: int|string} $values */
        $values = $this->validated();

        return new InterviewIndexFilters(
            q: $values['q'] ?? null,
            status: isset($values['status']) ? InterviewStatus::from($values['status']) : null,
            sort: InterviewSort::from($values['sort'] ?? InterviewSort::Upcoming->value),
            perPage: (int) ($values['per_page'] ?? 10),
            page: (int) ($values['page'] ?? 1),
        );
    }
}
