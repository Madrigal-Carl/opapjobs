<?php

namespace App\Models;

use App\Enums\InterviewMode;
use App\Enums\InterviewReply;
use App\Enums\InterviewStatus;
use Carbon\CarbonImmutable;
use Database\Factories\ApplicationInterviewFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * One booked interview slot. Rescheduling keeps the old row (status Rescheduled) and adds a new one.
 *
 * @property int $application_id
 * @property CarbonImmutable $scheduled_at Stored in UTC; `timezone` is the zone the staff member booked it in.
 * @property string $timezone
 * @property int|null $duration_minutes
 * @property InterviewMode $mode
 * @property string|null $location
 * @property string|null $meeting_link
 * @property string|null $interviewer_name
 * @property string|null $contact_person_name
 * @property string|null $contact_phone
 * @property string|null $notes
 * @property string|null $cancellation_reason Shown to the applicant in the cancellation email.
 * @property InterviewStatus $status
 * @property CarbonImmutable|null $status_changed_at
 * @property InterviewReply|null $applicant_reply
 * @property string|null $applicant_reply_note
 * @property CarbonImmutable|null $applicant_replied_at
 */
class ApplicationInterview extends Model
{
    /** @use HasFactory<ApplicationInterviewFactory> */
    use HasFactory;

    protected $fillable = [
        'application_id', 'scheduled_at', 'timezone', 'duration_minutes', 'mode', 'location', 'meeting_link',
        'interviewer_name', 'contact_person_name', 'contact_phone', 'notes', 'cancellation_reason', 'status',
        'scheduled_by_user_id', 'status_changed_by_user_id', 'status_changed_at',
        'applicant_reply', 'applicant_reply_note', 'applicant_replied_at',
    ];

    protected function casts(): array
    {
        return [
            'scheduled_at' => 'datetime',
            'duration_minutes' => 'integer',
            'mode' => InterviewMode::class,
            'status' => InterviewStatus::class,
            'status_changed_at' => 'datetime',
            'applicant_reply' => InterviewReply::class,
            'applicant_replied_at' => 'datetime',
        ];
    }

    /** @return BelongsTo<Application, $this> */
    public function application(): BelongsTo
    {
        return $this->belongsTo(Application::class);
    }

    /** @return BelongsTo<User, $this> */
    public function scheduledBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'scheduled_by_user_id')->withTrashed();
    }

    /** The applicant answers while the slot is still booked and ahead, and may change their mind until then. */
    public function canBeAnswered(): bool
    {
        return $this->status === InterviewStatus::Scheduled && $this->scheduled_at->isFuture();
    }

    /** The slot's start in the zone it was booked in, as shown to the applicant. */
    public function localStart(): CarbonImmutable
    {
        return $this->scheduled_at->setTimezone($this->timezone);
    }
}
