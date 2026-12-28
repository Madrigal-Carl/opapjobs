<?php

namespace App\Repositories;

use App\Enums\ApplicationStage;
use App\Models\Agency;
use App\Models\AgencyReview;
use App\Models\Application;
use App\Models\ApplicationInterview;
use App\Models\AuditLog;
use App\Models\JobPost;
use App\Models\User;

class AuditLogRepository
{
    public function recordJobPostChange(JobPost $post, User $actor, string $action, string $ipAddress): void
    {
        AuditLog::query()->create([
            'actor_user_id' => $actor->id, 'action' => 'job_post.'.$action,
            'subject_type' => JobPost::class, 'subject_id' => $post->id,
            'changes' => ['status' => $post->status->value], 'ip_address' => $ipAddress,
            'created_at' => now(),
        ]);
    }

    public function recordApplicationStageChange(Application $application, User $actor, ApplicationStage $from, ApplicationStage $to, string $ipAddress): void
    {
        AuditLog::query()->create([
            'actor_user_id' => $actor->id, 'action' => 'application.stage_changed',
            'subject_type' => Application::class, 'subject_id' => $application->id,
            'changes' => ['from' => $from->value, 'to' => $to->value], 'ip_address' => $ipAddress,
            'created_at' => now(),
        ]);
    }

    /** @param 'scheduled'|'rescheduled'|'status_changed'|'replied' $action */
    public function recordInterviewChange(ApplicationInterview $interview, User $actor, string $action, string $ipAddress): void
    {
        AuditLog::query()->create([
            'actor_user_id' => $actor->id, 'action' => 'interview.'.$action,
            'subject_type' => ApplicationInterview::class, 'subject_id' => $interview->id,
            'changes' => [
                'application_id' => $interview->application_id, 'status' => $interview->status->value,
                'scheduled_at' => $interview->scheduled_at->toISOString(),
            ],
            'ip_address' => $ipAddress, 'created_at' => now(),
        ]);
    }

    public function recordJobPostCreation(JobPost $post, string $ipAddress): void
    {
        AuditLog::query()->create([
            'actor_user_id' => $post->posted_by_user_id, 'action' => 'job_post.created',
            'subject_type' => JobPost::class, 'subject_id' => $post->id,
            'changes' => ['status' => $post->status->value], 'ip_address' => $ipAddress,
            'created_at' => now(),
        ]);
    }

    /**
     * @param  array<int, string>  $changed
     */
    public function log(User $actor, string $action, User $subject, array $changed = [], ?string $ipAddress = null): void
    {
        AuditLog::query()->create([
            'actor_user_id' => $actor->id,
            'action' => $action,
            'subject_type' => User::class,
            'subject_id' => $subject->id,
            'changes' => ['changed' => $changed],
            'ip_address' => $ipAddress,
            'created_at' => now(),
        ]);
    }

    /** @param array<string, mixed> $changes */
    public function recordAgencyChange(User $actor, string $action, Agency $agency, array $changes = [], ?string $ipAddress = null): void
    {
        AuditLog::query()->create([
            'actor_user_id' => $actor->id,
            'action' => 'agency.'.$action,
            'subject_type' => Agency::class,
            'subject_id' => $agency->id,
            'changes' => $changes,
            'ip_address' => $ipAddress,
            'created_at' => now(),
        ]);
    }

    /** @param array<string, mixed> $changes */
    public function recordReviewChange(User $actor, string $action, AgencyReview $review, array $changes = [], ?string $ipAddress = null): void
    {
        AuditLog::query()->create([
            'actor_user_id' => $actor->id,
            'action' => 'review.'.$action,
            'subject_type' => AgencyReview::class,
            'subject_id' => $review->id,
            'changes' => $changes,
            'ip_address' => $ipAddress,
            'created_at' => now(),
        ]);
    }
}
