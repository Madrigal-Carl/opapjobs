<?php

namespace App\Actions\JobPost;

use App\Data\JobPost\JobPostDuplicateData;
use App\Models\User;
use App\Services\JobPost\SystemJobPostService;

class ShowSystemJobPostAction
{
    public function __construct(private SystemJobPostService $service) {}

    /** @return array<string, mixed> */
    public function execute(int $id): array
    {
        return $this->service->details($id);
    }

    /** @return list<array{id: int, job_title: string, created_at: ?string, display_status: string}> */
    public function duplicates(User $actor, ?int $agencyId, JobPostDuplicateData $data): array
    {
        return $this->service->duplicates($actor, $agencyId, $data);
    }

    /** @return array<string, mixed> */
    public function createForm(): array
    {
        return $this->service->createFormData();
    }

    /** @return array<string, mixed> */
    public function editForm(int $id): array
    {
        return $this->service->editFormData($id);
    }
}
