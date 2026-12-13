<?php

namespace App\Enums;

enum Role: string
{
    case Applicant = 'applicant';
    case Agency = 'agency';
    case Admin = 'admin';
    case Superadmin = 'superadmin';

    /**
     * Roles that use one of an agency's staff seats: its admin and its staff.
     *
     * @return list<string>
     */
    public static function seatHolders(): array
    {
        return [self::Admin->value, self::Agency->value];
    }
}
