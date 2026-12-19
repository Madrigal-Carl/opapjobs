<?php

namespace App\Notifications;

use App\Models\ApplicationInterview;
use App\Models\User;
use App\Support\InterviewDetails;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/** The day-before interview reminder: email and bell for the applicant, bell only for agency staff. */
class InterviewReminderNotification extends Notification implements ShouldQueue
{
    use Queueable;

    public function __construct(public ApplicationInterview $interview, public bool $forApplicant) {}

    /** @return array<int, string> */
    public function via(User $notifiable): array
    {
        return $this->forApplicant ? ['mail', 'database', 'broadcast'] : ['database', 'broadcast'];
    }

    /**
     * @return array{icon: string, tone: string, title: string, body: string, url: string}
     */
    public function toArray(User $notifiable): array
    {
        $application = $this->interview->application;
        $when = $this->interview->localStart()->format('g:i A');

        return $this->forApplicant
            ? [
                'icon' => 'calendar', 'tone' => 'amber', 'title' => __('Interview tomorrow'),
                'body' => __(':job at :time with :agency.', ['job' => $application->jobPost->job_title, 'time' => $when, 'agency' => $application->jobPost->agency->agency_name]),
                'url' => route('applications'),
            ]
            : [
                'icon' => 'calendar', 'tone' => 'amber', 'title' => __('Interview tomorrow'),
                'body' => __(':name for :job at :time.', ['name' => $application->applicant->name, 'job' => $application->jobPost->job_title, 'time' => $when]),
                'url' => route('dashboard.applications.show', $application->id),
            ];
    }

    public function toMail(User $notifiable): MailMessage
    {
        $post = $this->interview->application->jobPost;
        $message = (new MailMessage)
            ->subject(__('Reminder: your interview for :job is tomorrow', ['job' => $post->job_title]))
            ->greeting(__('Hello :name,', ['name' => $notifiable->name]))
            ->line(__('Your interview with :agency for :job is tomorrow.', ['agency' => $post->agency->agency_name, 'job' => $post->job_title]));

        foreach (InterviewDetails::lines($this->interview) as $line) {
            $message->line($line);
        }

        return $message->action(__('View my applications'), route('applications'));
    }
}
