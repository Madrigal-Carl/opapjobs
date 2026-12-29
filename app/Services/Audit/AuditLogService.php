<?php

namespace App\Services\Audit;

use App\Models\AuditLog;
use App\Models\User;
use App\Repositories\Audit\AuditLogDirectoryRepository;
use App\Repositories\AuditLogRepository;
use App\Support\AuditLogIndexFilters;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\LazyCollection;

class AuditLogService
{
    public function __construct(private AuditLogDirectoryRepository $directory, private AuditLogRepository $audit) {}

    /** @return LengthAwarePaginator<int, AuditLog> */
    public function list(AuditLogIndexFilters $filters): LengthAwarePaginator
    {
        return $this->directory->paginate($filters);
    }

    /**
     * The download holds people's names and IP addresses, so taking one is recorded too.
     *
     * @return LazyCollection<int, AuditLog>
     */
    public function export(User $actor, AuditLogIndexFilters $filters, string $ipAddress): LazyCollection
    {
        $this->audit->log($actor, 'audit_log.exported', $actor, $filters->used(), $ipAddress);

        return $this->directory->export($filters);
    }
}
