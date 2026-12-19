<?php

namespace App\Actions\Site;

use App\Services\Site\JobsForYouService;

class SendJobsForYouAction
{
    public function __construct(private JobsForYouService $service) {}

    /** @return int How many emails went out. */
    public function execute(): int
    {
        return $this->service->sendAll();
    }
}
