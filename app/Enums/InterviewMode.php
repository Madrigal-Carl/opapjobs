<?php

namespace App\Enums;

enum InterviewMode: string
{
    case InPerson = 'in_person';
    case Online = 'online';
    case Phone = 'phone';

    /** The name shown to people, e.g. "In person". */
    public function label(): string
    {
        return match ($this) {
            self::InPerson => __('In person'),
            self::Online => __('Online'),
            self::Phone => __('Phone'),
        };
    }
}
