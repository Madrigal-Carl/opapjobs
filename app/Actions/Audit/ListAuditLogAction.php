<?php

namespace App\Actions\Audit;

use App\Models\AuditLog;
use App\Services\Audit\AuditLogService;
use App\Support\AuditLogIndexFilters;
use Illuminate\Pagination\LengthAwarePaginator;

class ListAuditLogAction
{
    public function __construct(private AuditLogService $service) {}

    /** @return LengthAwarePaginator<int, AuditLog> */
    public function execute(AuditLogIndexFilters $filters): LengthAwarePaginator
    {
        return $this->service->list($filters);
    }
}
