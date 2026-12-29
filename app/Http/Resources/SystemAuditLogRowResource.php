<?php

namespace App\Http\Resources;

use App\Enums\Role;
use App\Models\Agency;
use App\Models\AgencyReview;
use App\Models\Application;
use App\Models\ApplicationInterview;
use App\Models\AuditLog;
use App\Models\ContactMessage;
use App\Models\JobCategory;
use App\Models\JobPost;
use App\Models\JobSubcategory;
use App\Models\User;
use App\Support\AuditLogWording;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin AuditLog */
class SystemAuditLogRowResource extends JsonResource
{
    /** @return array{id: int, created_at: string, actor: array{name: string, role: ?string}, action: string, action_group: string, subject: ?array{type: string, id: int, name: ?string, url: ?string}, changes: list<array{label: string, from: ?string, to: ?string}>, ip_address: ?string} */
    public function toArray(Request $request): array
    {
        $entry = $this->resource;
        $actor = $entry->actor;

        return [
            'id' => $entry->id,
            'created_at' => $entry->created_at->toIso8601String(),
            'actor' => [
                'name' => $actor->name ?? 'Not known',
                'role' => match ($actor?->getRoleNames()->first()) {
                    Role::Superadmin->value => 'Superadmin',
                    Role::Admin->value => 'Agency admin',
                    Role::Agency->value => 'Agency staff',
                    Role::Applicant->value => 'Applicant',
                    default => null,
                },
            ],
            'action' => AuditLogWording::action($entry->action),
            'action_group' => AuditLogWording::actionGroup($entry->action),
            'subject' => in_array($entry->action, AuditLogWording::ACTIONS_WITHOUT_SUBJECT, true) ? null : [
                'type' => AuditLogWording::subjectType($entry->subject_type),
                'id' => $entry->subject_id,
                'name' => $this->subjectName($entry->subject),
                'url' => $this->subjectUrl($entry->subject),
            ],
            'changes' => AuditLogWording::changes($entry->action, $entry->changes),
            // 0.0.0.0 stands for "no address was known" when an entry is written.
            'ip_address' => $entry->ip_address === '0.0.0.0' ? null : $entry->ip_address,
        ];
    }

    private function subjectName(?Model $subject): ?string
    {
        return match (true) {
            $subject instanceof User => $subject->name,
            $subject instanceof Agency => $subject->agency_name,
            $subject instanceof JobPost => $subject->job_title,
            $subject instanceof Application => "{$subject->applicant->name} for {$subject->jobPost->job_title}",
            $subject instanceof ApplicationInterview => $this->subjectName($subject->application),
            $subject instanceof AgencyReview => "Review of {$subject->agency->agency_name}",
            $subject instanceof JobCategory => $subject->category_name,
            $subject instanceof JobSubcategory => $subject->subcategory_name,
            $subject instanceof ContactMessage => $subject->name ?? 'No name given',
            default => null,
        };
    }

    /** The record's own page, or its list searched for it. Null when no list would show it. */
    private function subjectUrl(?Model $subject): ?string
    {
        return match (true) {
            $subject instanceof User => $this->accountUrl($subject),
            $subject instanceof Agency => route('dashboard.system.agencies.show', $subject->id),
            $subject instanceof JobPost => route('dashboard.system.job-posts.show', $subject->id),
            $subject instanceof Application => $subject->applicant->trashed() ? null : route('dashboard.system.applications', ['q' => $subject->applicant->name]),
            $subject instanceof ApplicationInterview => $subject->application->applicant->trashed() ? null : route('dashboard.system.schedule', ['q' => $subject->application->applicant->name]),
            $subject instanceof AgencyReview => route('dashboard.system.reviews', ['q' => $subject->agency->agency_name]),
            $subject instanceof JobCategory, $subject instanceof JobSubcategory => route('dashboard.system.categories'),
            $subject instanceof ContactMessage => route('dashboard.system.contact-messages', ['q' => $subject->email]),
            default => null,
        };
    }

    private function accountUrl(User $user): ?string
    {
        $role = $user->getRoleNames()->first();

        return match (true) {
            in_array($role, Role::seatHolders(), true) && $user->agency_id !== null => route('dashboard.system.accounts', array_filter([
                'q' => $user->email, 'status' => $user->trashed() ? 'archived' : null,
            ])),
            // The applicants list leaves suspended and hidden people out unless asked for them.
            $role === Role::Applicant->value && ! $user->trashed() => route('dashboard.system.applicants', array_filter([
                'q' => $user->name,
                'status' => $user->suspended_at !== null ? 'suspended' : ($user->applicantProfile?->is_visible_to_agencies ? null : 'hidden'),
            ])),
            $role === Role::Superadmin->value && ! $user->trashed() => route('dashboard.system.superadmins'),
            default => null,
        };
    }
}
