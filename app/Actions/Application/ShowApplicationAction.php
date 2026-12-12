<?php

namespace App\Actions\Application;

use App\Models\Application;
use App\Models\User;
use App\Services\Application\ApplicationService;
use Illuminate\Support\Facades\DB;

class ShowApplicationAction
{
    public function __construct(private ApplicationService $service) {}

    /**
     * @return array{application: Application, neighbours: array{previous: int|null, next: int|null}}
     */
    public function execute(User $user, int $id): array
    {
        return DB::transaction(function () use ($user, $id): array {
            $application = $this->service->show($user, $id);

            return [
                'application' => $application,
                'neighbours' => $this->service->neighbours($user, $application),
            ];
        });
    }
}
