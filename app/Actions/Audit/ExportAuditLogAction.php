<?php

namespace App\Actions\Audit;

use App\Models\AuditLog;
use App\Models\User;
use App\Services\Audit\AuditLogService;
use App\Support\AuditLogIndexFilters;
use Illuminate\Support\LazyCollection;

class ExportAuditLogAction
{
    public function __construct(private AuditLogService $service) {}

    /** @return LazyCollection<int, AuditLog> */
    public function execute(User $user, AuditLogIndexFilters $filters, string $ipAddress): LazyCollection
    {
        return $this->service->export($user, $filters, $ipAddress);
    }
}
