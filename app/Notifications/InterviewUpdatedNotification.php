<?php

namespace App\Notifications;

use App\Enums\InterviewStatus;
use App\Models\ApplicationInterview;
use App\Models\User;
use App\Support\InterviewDetails;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;
use InvalidArgumentException;

/**
 * Tells the applicant their interview was rescheduled, cancelled or marked not attended.
 * Sent from a queued listener, so it is not queued again.
 */
class InterviewUpdatedNotification extends Notification
{
    public function __construct(public ApplicationInterview $interview, public InterviewStatus $status)
    {
        if (! $status->notifiesApplicant()) {
            throw new InvalidArgumentException("Interviews marked {$status->value} are not emailed.");
        }
    }

    /**
     * Get the notification's delivery channels.
     *
     * @return array<int, string>
     */
    public function via(User $notifiable): array
    {
        return ['mail', 'database', 'broadcast'];
    }

    /**
     * The bell entry: the email's subject.
     *
     * @return array{icon: string, tone: string, title: string, body: string, url: string}
     */
    public function toArray(User $notifiable): array
    {
        $post = $this->interview->application->jobPost;
        [$title] = $this->content(['job' => $post->job_title, 'agency' => $post->agency->agency_name ?? __('the agency')]);

        return [
            'icon' => 'calendar', 'tone' => $this->status === InterviewStatus::Rescheduled ? 'blue' : 'amber',
            'title' => $title, 'body' => $post->agency->agency_name ?? '',
            'url' => route('applications'),
        ];
    }

    /**
     * Get the mail representation of the notification.
     */
    public function toMail(User $notifiable): MailMessage
    {
        $post = $this->interview->application->jobPost;
        $replacements = ['job' => $post->job_title, 'agency' => $post->agency->agency_name ?? __('the agency')];
        [$subject, $lines] = $this->content($replacements);

        $message = (new MailMessage)
            ->subject($subject)
            ->greeting(__('Hello :name,', ['name' => $notifiable->name]));

        foreach ($lines as $line) {
            $message->line($line);
        }

        return $message->action(__('View my applications'), route('applications'));
    }

    /**
     * @param  array{job: string, agency: string}  $replacements
     * @return array{0: string, 1: list<string>}
     */
    private function content(array $replacements): array
    {
        return match ($this->status) {
            InterviewStatus::Rescheduled => [
                __('Your interview for :job has been rescheduled', $replacements),
                [
                    __(':agency has rescheduled your interview for :job. Here are the new details:', $replacements),
                    ...InterviewDetails::lines($this->interview),
                ],
            ],
            InterviewStatus::Cancelled => [
                __('Your interview for :job has been cancelled', $replacements),
                [
                    __(':agency has cancelled your interview for :job.', $replacements),
                    ...($this->interview->cancellation_reason === null ? [] : [__('Reason: :reason', ['reason' => $this->interview->cancellation_reason])]),
                    __('The agency will contact you if a new schedule is set.'),
                ],
            ],
            InterviewStatus::NotAttended => [
                __('You missed your interview for :job', $replacements),
                array_values(array_filter([
                    __(':agency has marked you as not attending your interview for :job.', $replacements),
                    __('If you think this is a mistake or would like to ask about the next steps, please contact the agency.'),
                    $this->contactLine(),
                ])),
            ],
            default => throw new InvalidArgumentException("Interviews marked {$this->status->value} are not emailed."),
        };
    }

    private function contactLine(): ?string
    {
        $contact = trim(implode(' · ', array_filter([$this->interview->contact_person_name, $this->interview->contact_phone])));

        if ($contact === '') {
            return null;
        }

        return __('Contact: :contact', ['contact' => $contact]);
    }
}
