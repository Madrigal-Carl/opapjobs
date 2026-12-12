<?php

namespace App\Services\Agency;

use App\Models\Agency;
use App\Models\User;
use App\Repositories\Agency\SystemAgencyRepository;
use App\Repositories\AuditLogRepository;
use App\Support\AgencyIndexFilters;
use Illuminate\Pagination\LengthAwarePaginator;

/** The superadmin console's agency management. */
class SystemAgencyService
{
    public const STATUS_VERBS = ['suspend', 'reactivate', 'archive', 'restore'];

    public function __construct(
        private SystemAgencyRepository $agencies,
        private AuditLogRepository $auditLogs,
    ) {}

    /** @return LengthAwarePaginator<int, Agency> */
    public function list(AgencyIndexFilters $filters): LengthAwarePaginator
    {
        return $this->agencies->paginate($filters);
    }

    /** @return array{total: int, verified: int, suspended: int, seatsUsed: int, seatsLimit: int} */
    public function kpis(): array
    {
        return $this->agencies->kpis();
    }

    public function logoPath(int $agencyId): ?string
    {
        return $this->agencies->logoPath($agencyId);
    }

    /** Applies one status verb; a verb that changes nothing writes no audit row. */
    public function changeStatus(User $actor, int $agencyId, string $verb, ?string $ipAddress): void
    {
        $this->apply($actor, $this->agencies->findForUpdate($agencyId), $verb, $ipAddress);
    }

    /** @param list<int> $agencyIds */
    public function bulkArchive(User $actor, array $agencyIds, ?string $ipAddress): void
    {
        foreach ($this->agencies->lockCurrent($agencyIds) as $agency) {
            $this->apply($actor, $agency, 'archive', $ipAddress);
        }
    }

    private function apply(User $actor, Agency $agency, string $verb, ?string $ipAddress): void
    {
        $from = $agency->statusLabel();

        $changed = match ($verb) {
            'suspend' => ! $agency->trashed() && $agency->suspended_at === null && $agency->forceFill(['suspended_at' => now()])->save(),
            'reactivate' => ! $agency->trashed() && $agency->suspended_at !== null && $agency->forceFill(['suspended_at' => null])->save(),
            'archive' => ! $agency->trashed() && (bool) $agency->delete(),
            'restore' => $agency->trashed() && $agency->restore(),
            default => throw new \InvalidArgumentException("Unknown agency status verb [{$verb}]."),
        };

        if ($changed) {
            $action = ['suspend' => 'suspended', 'reactivate' => 'reactivated', 'archive' => 'archived', 'restore' => 'restored'][$verb];
            $this->auditLogs->recordAgencyChange($actor, $action, $agency, ['from' => $from, 'to' => $agency->statusLabel()], $ipAddress);
        }
    }
}
