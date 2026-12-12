<?php

namespace App\Actions\Agency;

use App\Models\User;
use App\Services\Agency\SystemAgencyService;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;

class UpdateSystemAgencyAction
{
    public function __construct(private SystemAgencyService $service) {}

    /** @param array<string, mixed> $attributes */
    public function execute(User $actor, int $agencyId, array $attributes, ?UploadedFile $logo, ?string $ipAddress): void
    {
        DB::transaction(fn () => $this->service->update($actor, $agencyId, $attributes, $logo, $ipAddress));
    }
}
