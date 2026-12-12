<?php

namespace App\Actions\Applicant;

use App\Models\User;
use App\Services\Applicant\ApplicantDirectoryService;
use App\Support\ApplicantIndexFilters;
use Illuminate\Support\Facades\DB;

class ListApplicantsAction
{
    public function __construct(private ApplicantDirectoryService $service) {}

    /** @return array<string, mixed> */
    public function execute(User $viewer, ApplicantIndexFilters $filters, bool $includeRows = true, bool $includeKpis = false): array
    {
        return DB::transaction(fn (): array => [
            'applicants' => $includeRows ? $this->service->list($viewer, $filters) : null,
            'kpis' => $includeKpis ? $this->service->kpis($viewer) : null,
        ]);
    }
}
