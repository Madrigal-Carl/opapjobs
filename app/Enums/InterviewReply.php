<?php

namespace App\Enums;

/** What an applicant answered to an interview booking. */
enum InterviewReply: string
{
    case Confirmed = 'confirmed';
    case Declined = 'declined';
    case MoveRequested = 'move_requested';
}
