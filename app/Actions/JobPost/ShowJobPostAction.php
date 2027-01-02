<?php

namespace App\Actions\JobPost;

use App\Enums\InterviewStatus;
use App\Models\Application;
use App\Models\ApplicationInterview;
use App\Models\AuditLog;
use App\Models\JobPost;
use App\Models\JobPostLanguage;
use App\Models\User;

/**
 * The staff and superadmin Job detail page: the post, its applicants and what happened to it.
 */
class ShowJobPostAction
{
    /** @return array<string, mixed> */
    public function execute(User $user, int $id): array
    {
        $post = JobPost::query()->visibleTo($user)
            ->with(['agency:id,pathway,agency_name,suspended_at', 'poster:id,name,email', 'subcategory.category', 'languages'])
            ->findOrFail($id);

        $applications = Application::query()
            ->where('job_post_id', $post->id)
            ->with([
                'applicant:id,name',
                'interviews' => fn ($query) => $query
                    ->whereNotIn('status', [InterviewStatus::Cancelled, InterviewStatus::Rescheduled])
                    ->latest('scheduled_at'),
            ])
            ->orderByDesc('submitted_at')
            ->get();

        return [
            'jobPost' => [
                ...$post->only([
                    'id', 'job_title', 'job_order_number', 'work_location', 'recruitment_type', 'contract_type',
                    'salary_currency', 'monthly_salary_min', 'monthly_salary_max', 'education_level',
                    'min_experience_years', 'max_experience_years', 'gender_requirement', 'job_description',
                    'vacant_positions', 'contact_person_name', 'contact_email', 'contact_phone', 'is_urgent',
                ]),
                'display_status' => $post->display_status->value,
                'pathway' => $post->agency?->pathway?->value,
                'agency' => $post->agency === null ? null : [
                    'id' => $post->agency->id, 'name' => $post->agency->agency_name,
                    'suspended' => $post->agency->suspended_at !== null,
                ],
                'category' => $post->subcategory?->category?->category_name,
                'subcategory' => $post->subcategory?->subcategory_name,
                'closing_date' => $post->closing_date?->toDateString(),
                'closing_date_passed' => $post->closingDatePassed(),
                'created_at' => $post->created_at->toIso8601String(),
                'updated_at' => $post->updated_at->toIso8601String(),
                'poster' => $post->poster?->only(['name', 'email']),
                'languages' => $post->languages
                    ->map(fn (JobPostLanguage $language): array => $language->only(['language', 'proficiency']))
                    ->all(),
            ],
            'applicants' => $applications
                ->map(fn (Application $application): array => [
                    'id' => $application->id,
                    'name' => (string) $application->applicant?->name,
                    'stage' => $application->stage->label(),
                    'submitted_at' => $application->submitted_at->toIso8601String(),
                    'interview_at' => $application->interviews->first(
                        fn (ApplicationInterview $interview): bool => $interview->status === InterviewStatus::Scheduled,
                    )?->scheduled_at->toIso8601String(),
                ])
                ->all(),
            'activity' => AuditLog::query()
                ->where('subject_type', JobPost::class)
                ->where('subject_id', $post->id)
                ->with('actor:id,name')
                ->latest('created_at')
                ->limit(10)
                ->get()
                ->map(fn (AuditLog $entry): array => [
                    'action' => $entry->action,
                    'actor' => $entry->actor?->name,
                    'created_at' => $entry->created_at->toIso8601String(),
                ])
                ->all(),
        ];
    }
}
