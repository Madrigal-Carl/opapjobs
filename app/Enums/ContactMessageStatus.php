<?php

namespace App\Enums;

enum ContactMessageStatus: string
{
    case New = 'new';
    case Open = 'open';
    case Resolved = 'resolved';
}
