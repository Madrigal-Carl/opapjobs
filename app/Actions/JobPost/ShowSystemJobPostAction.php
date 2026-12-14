<?php

namespace App\Actions\JobPost;

use App\Services\JobPost\SystemJobPostService;

class ShowSystemJobPostAction
{
    public function __construct(private SystemJobPostService $service) {}

    /** @return array<string, mixed> */
    public function execute(int $id): array
    {
        return $this->service->details($id);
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
