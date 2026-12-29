<?php

namespace App\Actions\Applicant;

use App\Models\User;
use App\Services\Applicant\ApplicantDirectoryService;
use App\Support\ApplicantIndexFilters;
use Illuminate\Support\Facades\DB;

class ShowApplicantProfileAction
{
    public function __construct(private ApplicantDirectoryService $service) {}

    /** @return array{profile: User, neighbours: array{previous: int|null, next: int|null}, saved: bool}|null */
    public function execute(User $viewer, int $userId, ApplicantIndexFilters $filters, ?string $ipAddress): ?array
    {
        return DB::transaction(fn (): ?array => $this->service->show($viewer, $userId, $filters, $ipAddress));
    }
}
