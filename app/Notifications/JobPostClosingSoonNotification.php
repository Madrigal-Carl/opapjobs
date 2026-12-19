<?php

namespace App\Notifications;

use App\Models\JobPost;
use App\Models\User;
use Illuminate\Notifications\Notification;

/** Bell only: a job post closes in 3 days. Goes to its poster and the agency admin. */
class JobPostClosingSoonNotification extends Notification
{
    public function __construct(public JobPost $post) {}

    /** @return array<int, string> */
    public function via(User $notifiable): array
    {
        return ['database', 'broadcast'];
    }

    /**
     * @return array{icon: string, tone: string, title: string, body: string, url: string}
     */
    public function toArray(User $notifiable): array
    {
        return [
            'icon' => 'clock',
            'tone' => 'amber',
            'title' => __('Job post closes in 3 days'),
            'body' => __(':job closes on :date. Extend it if you still need people.', ['job' => $this->post->job_title, 'date' => $this->post->closing_date?->format('M j')]),
            'url' => route('dashboard.jobs.show', $this->post->id),
        ];
    }
}
