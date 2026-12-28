<?php

namespace App\Exceptions\Application;

use App\Enums\ApplicationStage;
use App\Enums\InterviewStatus;
use RuntimeException;

class IllegalApplicationTransitionException extends RuntimeException
{
    public static function terminal(ApplicationStage $stage): self
    {
        return new self(__('Applications in the :stage stage can no longer change.', ['stage' => $stage->label()]));
    }

    public static function interviewRequired(): self
    {
        return new self(__('Schedule the interview to move this application to For Interview.'));
    }

    public static function cannotSchedule(ApplicationStage $stage): self
    {
        return new self(__('Interviews cannot be scheduled for applications in the :stage stage.', ['stage' => $stage->label()]));
    }

    public static function interviewNotAnswerable(): self
    {
        return new self(__('This interview can no longer be answered. Please contact the agency.'));
    }

    public static function interviewClosed(InterviewStatus $status): self
    {
        return new self(__('This interview is already marked :status.', ['status' => $status->label()]));
    }
}
