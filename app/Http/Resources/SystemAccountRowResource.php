<?php

namespace App\Http\Resources;

use App\Models\AuditLog;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Illuminate\Support\Str;

/** The staff row plus the agency, role and recent activity. An agency's internal notes are left out. */
class SystemAccountRowResource extends AccountRowResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $user = $this->resource;
        $isAgencyAdmin = $user->agency->admin_user_id === $user->id;

        return [
            ...Arr::except(parent::toArray($request), ['notes']),
            'role' => $user->roles->first()?->name,
            'agency' => ['id' => $user->agency->id, 'name' => $user->agency->agency_name],
            'is_agency_admin' => $isAgencyAdmin,
            'two_factor_enabled' => $user->hasEnabledTwoFactorAuthentication(),
            // Who can take over before this admin is suspended.
            'admin_candidates' => $isAgencyAdmin
                ? $user->agency->staffUsers->map(fn (User $staff): array => ['id' => $staff->id, 'name' => $staff->name])->values()->all()
                : [],
            'created_by' => $user->creator?->name,
            'activity' => $user->auditLogs->map(fn (AuditLog $log): array => [
                'id' => $log->id,
                'title' => Str::ucfirst(str_replace(['.', '_'], ' ', $log->action)),
                'created_at' => $log->created_at->toIso8601String(),
            ])->all(),
        ];
    }
}
