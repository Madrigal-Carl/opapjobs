<?php

namespace App\Repositories\Employer;

use App\Models\Employer;
use Illuminate\Database\Eloquent\Collection;

class EmployerRepository
{
    public function nameExists(int $agencyId, string $name, ?int $exceptId = null): bool
    {
        return Employer::query()->where('agency_id', $agencyId)
            ->whereRaw('LOWER(employer_name) = LOWER(?)', [$name])
            ->when($exceptId !== null, fn ($query) => $query->whereKeyNot($exceptId))->exists();
    }

    /**
     * shortcut: the whole list on one page, like the job form's picker; paginate once an agency has hundreds.
     *
     * @return Collection<int, Employer>
     */
    public function forAgency(int $agencyId): Collection
    {
        return Employer::query()->where('agency_id', $agencyId)
            ->withCount(['jobPosts as open_jobs_count' => fn ($posts) => $posts->active()])
            ->orderBy('employer_name')->orderBy('id')->get();
    }

    public function findForUpdate(int $agencyId, int $id): Employer
    {
        return Employer::query()->where('agency_id', $agencyId)->lockForUpdate()->findOrFail($id);
    }

    /** @param array{agency_id: int, employer_name: string, employer_location: string, employer_license_number: string} $attributes */
    public function create(array $attributes): Employer
    {
        return Employer::query()->create($attributes);
    }
}
