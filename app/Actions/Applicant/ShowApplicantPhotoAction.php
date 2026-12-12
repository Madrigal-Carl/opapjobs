<?php

namespace App\Actions\Applicant;

use App\Services\Applicant\ApplicantDirectoryService;

class ShowApplicantPhotoAction
{
    public function __construct(private ApplicantDirectoryService $service) {}

    /** Storage path of the photo, or null when the applicant is hidden or has none. */
    public function execute(int $userId): ?string
    {
        return $this->service->photoPath($userId);
    }
}
