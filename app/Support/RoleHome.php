<?php

namespace App\Support;

use App\Enums\Permission;
use App\Models\User;
use Illuminate\Contracts\Auth\MustVerifyEmail;

class RoleHome
{
    public static function pathFor(?User $user): string
    {
        if ($user instanceof MustVerifyEmail && ! $user->hasVerifiedEmail()) {
            return route('verification.notice', absolute: false);
        }

        return match (true) {
            // Superadmins pass this too and see the system overview there.
            $user?->can(Permission::AccessDashboard->value) => route('dashboard.overview', absolute: false),
            default => route('home', absolute: false),
        };
    }
}
