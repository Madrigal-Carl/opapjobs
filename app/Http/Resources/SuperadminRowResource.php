<?php

namespace App\Http\Resources;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin User */
class SuperadminRowResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'email' => $this->email,
            'is_self' => $this->id === $request->user()?->id,
            'status' => match (true) {
                $this->suspended_at !== null => 'suspended',
                // Set once they choose a password from the invitation.
                $this->email_verified_at === null => 'invited',
                default => 'active',
            },
            'two_factor_enabled' => $this->hasEnabledTwoFactorAuthentication(),
            'last_login_at' => $this->last_login_at?->toIso8601String(),
        ];
    }
}
