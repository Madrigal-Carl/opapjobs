<?php

namespace App\Events;

use App\Models\User;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

/** Staff have a new sign-in email and no password yet: on creation, or when an admin changes the email. */
class StaffAccountCreated
{
    use Dispatchable, SerializesModels;

    public function __construct(public User $user) {}
}
