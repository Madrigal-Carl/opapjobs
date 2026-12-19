<?php

namespace App\Actions\Agency;

use App\Models\User;
use App\Services\Agency\SystemAgencyService;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;

/** The agency admin's page for their own agency's public profile. */
class AgencyProfileAction
{
    public function __construct(private SystemAgencyService $service) {}

    /** @return array<string, mixed> */
    public function show(User $admin): array
    {
        return $this->service->profile($admin);
    }

    /** @param array<string, mixed> $attributes */
    public function update(User $admin, array $attributes, ?UploadedFile $logo, bool $removeLogo, ?string $ipAddress): void
    {
        DB::transaction(fn () => $this->service->updateProfile($admin, $attributes, $logo, $removeLogo, $ipAddress));
    }
}
