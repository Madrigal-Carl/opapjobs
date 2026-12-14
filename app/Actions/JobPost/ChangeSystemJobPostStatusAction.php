<?php

namespace App\Actions\JobPost;

use App\Models\JobPost;
use App\Models\User;
use App\Services\JobPost\SystemJobPostService;
use Illuminate\Support\Facades\DB;

class ChangeSystemJobPostStatusAction
{
    public function __construct(private SystemJobPostService $service) {}

    public function execute(User $actor, int $id, string $change, ?string $closingDate, string $ipAddress): JobPost
    {
        return DB::transaction(fn (): JobPost => $this->service->changeStatus($actor, $id, $change, $closingDate, $ipAddress));
    }
}
