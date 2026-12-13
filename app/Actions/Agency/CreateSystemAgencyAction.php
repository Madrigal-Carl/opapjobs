<?php

namespace App\Actions\Agency;

use App\Models\Agency;
use App\Models\User;
use App\Services\Agency\SystemAgencyService;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;

class CreateSystemAgencyAction
{
    public function __construct(private SystemAgencyService $service) {}

    /** @param array<string, mixed> $attributes */
    public function execute(User $actor, array $attributes, string $adminName, string $adminEmail, bool $verified, bool $active, ?UploadedFile $logo, ?string $ipAddress): Agency
    {
        return DB::transaction(fn (): Agency => $this->service->create($actor, $attributes, $adminName, $adminEmail, $verified, $active, $logo, $ipAddress));
    }
}
