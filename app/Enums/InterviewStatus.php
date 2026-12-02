<?php

namespace App\Enums;

use Illuminate\Support\Str;

enum InterviewStatus: string
{
    case Scheduled = 'scheduled';
    case Attended = 'attended';
    case NotAttended = 'not_attended';
    case Cancelled = 'cancelled';
    case Rescheduled = 'rescheduled';

    /** The name shown to people, e.g. "Not Attended". */
    public function label(): string
    {
        return Str::headline($this->value);
    }

    /**
     * Outcomes staff set by hand. Rescheduled only comes from booking a new slot.
     *
     * @return list<self>
     */
    public static function manualOutcomes(): array
    {
        return [self::Attended, self::NotAttended, self::Cancelled];
    }

    /** Whether the applicant is emailed when an interview moves to this status. */
    public function notifiesApplicant(): bool
    {
        return in_array($this, [self::Rescheduled, self::Cancelled, self::NotAttended], true);
    }
}
