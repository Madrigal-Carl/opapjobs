<?php

namespace App\Notifications;

use App\Enums\InterviewReply;
use App\Models\ApplicationInterview;
use App\Models\User;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/** Sent to agency staff from a queued listener, so the notification itself is not queued again. */
class InterviewReplyNotification extends Notification
{
    public function __construct(
        public ApplicationInterview $interview,
        public InterviewReply $reply,
        public ?string $note,
        public bool $email = true,
    ) {}

    /** @return array<int, string> */
    public function via(User $notifiable): array
    {
        return $this->email ? ['mail', 'database', 'broadcast'] : ['database', 'broadcast'];
    }

    /** @return array{icon: string, tone: string, title: string, body: string, url: string} */
    public function toArray(User $notifiable): array
    {
        return [
            'icon' => 'calendar',
            'tone' => $this->reply === InterviewReply::Confirmed ? 'teal' : 'amber',
            'title' => $this->title(),
            'body' => $this->summary(),
            'url' => route('dashboard.applications.show', $this->interview->application_id),
        ];
    }

    public function toMail(User $notifiable): MailMessage
    {
        $message = (new MailMessage)
            ->subject($this->title().': '.$this->interview->application->jobPost->job_title)
            ->greeting(__('Hello :name,', ['name' => $notifiable->name]))
            ->line($this->summary());

        if ($this->note !== null) {
            $message->line(__('Their note: :note', ['note' => $this->note]));
        }

        return $message->action(__('View application'), route('dashboard.applications.show', $this->interview->application_id));
    }

    private function title(): string
    {
        return match ($this->reply) {
            InterviewReply::Confirmed => __('Interview confirmed'),
            InterviewReply::Declined => __('Interview declined'),
            InterviewReply::MoveRequested => __('New interview time requested'),
        };
    }

    private function summary(): string
    {
        $replacements = [
            'name' => $this->interview->application->applicant->name,
            'job' => $this->interview->application->jobPost->job_title,
            'time' => $this->interview->localStart()->format('M j, g:i A'),
        ];

        return match ($this->reply) {
            InterviewReply::Confirmed => __(':name will attend the :job interview on :time.', $replacements),
            InterviewReply::Declined => __(':name can’t attend the :job interview on :time.', $replacements),
            InterviewReply::MoveRequested => __(':name asked to move the :job interview on :time.', $replacements),
        };
    }
}
