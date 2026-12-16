<?php

namespace App\Repositories\JobPost;

use App\Models\Agency;
use App\Models\JobPost;
use Illuminate\Database\Eloquent\Collection;

/** Job posts across every agency, for the superadmin console. */
class SystemJobPostRepository
{
    public function find(int $id, bool $lock = false): JobPost
    {
        $query = JobPost::query()->with(['agency' => fn ($agency) => $agency->withTrashed()]);

        return ($lock ? $query->lockForUpdate() : $query)->findOrFail($id);
    }

    /** @return Collection<int, Agency> */
    public function activeAgencies(): Collection
    {
        return Agency::query()->whereNull('suspended_at')->orderBy('agency_name')->get();
    }

    public function findActiveAgency(int $id): Agency
    {
        return Agency::query()->whereNull('suspended_at')->findOrFail($id);
    }
}
