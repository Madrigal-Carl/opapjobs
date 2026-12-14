<?php

namespace App\Actions\JobPost;

use App\Data\JobPost\StoreJobPostData;
use App\Data\JobPost\UpdateJobPostData;
use App\Models\JobPost;
use App\Models\User;
use App\Services\JobPost\SystemJobPostService;
use Illuminate\Support\Facades\DB;

class SaveSystemJobPostAction
{
    public function __construct(private SystemJobPostService $service) {}

    public function create(User $actor, int $agencyId, StoreJobPostData $data): JobPost
    {
        return DB::transaction(fn (): JobPost => $this->service->create($actor, $agencyId, $data));
    }

    public function update(User $actor, int $id, UpdateJobPostData $data): JobPost
    {
        return DB::transaction(fn (): JobPost => $this->service->update($actor, $id, $data));
    }
}
