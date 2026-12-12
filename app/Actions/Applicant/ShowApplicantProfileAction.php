<?php

namespace App\Actions\Applicant;

use App\Models\User;
use App\Services\Applicant\ApplicantDirectoryService;

class ShowApplicantProfileAction
{
    public function __construct(private ApplicantDirectoryService $service) {}

    /** @return array{profile: User, neighbours: array{previous: int|null, next: int|null}, saved: bool}|null */
    public function execute(User $viewer, int $userId): ?array
    {
        return $this->service->show($viewer, $userId);
    }
}
