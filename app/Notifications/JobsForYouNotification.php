<?php

namespace App\Notifications;

use App\Models\JobPost;
use App\Models\User;
use App\Support\PublicDisplay;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;
use Illuminate\Support\Facades\URL;

/** The Monday "Jobs for you" email: matching jobs with a reason, then the newest others. Email only. */
class JobsForYouNotification extends Notification implements ShouldQueue
{
    use Queueable;

    /**
     * @param  list<array{post: JobPost, reason: string}>  $recommended
     * @param  list<JobPost>  $new
     */
    public function __construct(public array $recommended, public array $new) {}

    /** @return array<int, string> */
    public function via(User $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(User $notifiable): MailMessage
    {
        $total = count($this->recommended) + count($this->new);
        $card = fn (JobPost $post, ?string $reason = null): array => [
            'title' => $post->job_title,
            'reason' => $reason,
            'agency' => $post->agency->agency_name,
            'verified' => $post->agency->verified_at !== null,
            'salary' => PublicDisplay::salary($post->salary_currency?->value, $post->monthly_salary_min, $post->monthly_salary_max),
            'location' => $post->work_location,
            'vacancies' => $post->vacant_positions,
            'closes' => $post->closing_date?->format('M j, Y'),
            'url' => route('jobs.show', $post->id),
        ];

        return (new MailMessage)
            ->subject(trans_choice(':count job for you this week, :name|:count jobs for you this week, :name', $total, ['name' => $notifiable->name]))
            ->markdown('mail.jobs-for-you', [
                'name' => $notifiable->name,
                'recommended' => array_map(fn (array $pick): array => $card($pick['post'], $pick['reason']), $this->recommended),
                'new' => array_map(fn (JobPost $post): array => $card($post), $this->new),
                'browseUrl' => route('jobs.index'),
                'settingsUrl' => route('settings.emails'),
                'stopUrl' => URL::signedRoute('jobs-for-you.stop', ['user' => $notifiable->id]),
            ]);
    }
}
