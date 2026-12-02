<?php

namespace App\Support;

use App\Enums\InterviewMode;
use App\Models\ApplicationInterview;

/** The applicant-facing lines describing an interview slot, shared by every interview email. */
class InterviewDetails
{
    /** @return list<string> */
    public static function lines(ApplicationInterview $interview): array
    {
        $start = $interview->localStart();
        $contact = trim(implode(' · ', array_filter([$interview->contact_person_name, $interview->contact_phone])));

        $lines = [__('Date and time: :when (:zone)', ['when' => $start->format('l, F j, Y \a\t g:i A'), 'zone' => $interview->timezone])];
        if ($interview->duration_minutes !== null) {
            $lines[] = __('Duration: :minutes minutes', ['minutes' => $interview->duration_minutes]);
        }
        $lines[] = __('Interview type: :mode', ['mode' => $interview->mode->label()]);
        if ($interview->mode === InterviewMode::InPerson && $interview->location) {
            $lines[] = __('Location: :location', ['location' => $interview->location]);
        }
        if ($interview->mode === InterviewMode::Online && $interview->meeting_link) {
            $lines[] = __('Meeting link: :link', ['link' => $interview->meeting_link]);
        }
        if ($interview->interviewer_name) {
            $lines[] = __('Interviewer: :name', ['name' => $interview->interviewer_name]);
        }
        if ($contact !== '') {
            $lines[] = __('Contact: :contact', ['contact' => $contact]);
        }
        if ($interview->notes) {
            $lines[] = __('Notes from the agency: :notes', ['notes' => $interview->notes]);
        }

        return $lines;
    }
}
