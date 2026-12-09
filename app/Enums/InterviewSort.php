<?php

namespace App\Enums;

enum InterviewSort: string
{
    case Upcoming = 'upcoming';
    case Newest = 'newest';
    case Oldest = 'oldest';
}
