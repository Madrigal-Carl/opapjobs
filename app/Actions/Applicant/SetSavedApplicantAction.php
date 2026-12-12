<?php

namespace App\Actions\Applicant;

use App\Models\User;
use App\Services\Applicant\ApplicantDirectoryService;

class SetSavedApplicantAction
{
    public function __construct(private ApplicantDirectoryService $service) {}

    public function execute(User $viewer, int $userId, bool $saved): void
    {
        $this->service->setSaved($viewer, $userId, $saved);
    }
}
