<?php

namespace App\Notifications;

use App\Models\Application;
use App\Models\User;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * Sent to agency staff from a queued listener, so the notification itself is not queued again.
 * `$email` is false for the second recipient, who only sees it in the bell.
 */
class AgencyApplicationNotification extends Notification
{
    public function __construct(
        public Application $application,
        public bool $withdrawn = false,
        public bool $cancelledInterview = false,
        public bool $email = true,
    ) {}

    /**
     * Get the notification's delivery channels.
     *
     * @return array<int, string>
     */
    public function via(User $notifiable): array
    {
        return $this->email ? ['mail', 'database', 'broadcast'] : ['database', 'broadcast'];
    }

    /**
     * The bell entry.
     *
     * @return array{icon: string, tone: string, title: string, body: string, url: string}
     */
    public function toArray(User $notifiable): array
    {
        $replacements = ['name' => $this->application->applicant->name, 'job' => $this->application->jobPost->job_title];

        return [
            'icon' => $this->withdrawn ? 'userX' : 'userPlus',
            'tone' => $this->withdrawn ? 'navy' : 'teal',
            'title' => $this->withdrawn ? __('Application withdrawn') : __('New application'),
            'body' => $this->withdrawn
                ? __(':name withdrew from :job.', $replacements)
                : __(':name applied for :job.', $replacements),
            'url' => route('dashboard.applications.show', $this->application),
        ];
    }

    /**
     * Get the mail representation of the notification.
     */
    public function toMail(User $notifiable): MailMessage
    {
        $replacements = ['name' => $this->application->applicant->name, 'job' => $this->application->jobPost->job_title];

        $message = (new MailMessage)
            ->subject($this->withdrawn
                ? __('Application withdrawn: :job', $replacements)
                : __('New application: :job', $replacements))
            ->greeting(__('Hello :name,', ['name' => $notifiable->name]))
            ->line($this->withdrawn
                ? __(':name has withdrawn their application for :job.', $replacements)
                : __(':name has applied for :job.', $replacements));

        if ($this->cancelledInterview) {
            $message->line(__('Their scheduled interview has been cancelled.'));
        }

        return $message->action(__('View application'), route('dashboard.applications.show', $this->application));
    }
}
