<?php

namespace App\Repositories\Site;

use App\Enums\Pathway;
use App\Enums\Role;
use App\Models\JobPost;
use App\Models\User;
use App\Repositories\Site\Concerns\SearchesPublicText;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Collection;

/** Reads for the Monday "Jobs for you" email. */
class JobsForYouRepository
{
    use SearchesPublicText;

    /**
     * Applicants who turned the email on and can still sign in, with what matching needs.
     *
     * @param  callable(User): void  $callback
     */
    public function eachRecipient(callable $callback): void
    {
        User::query()->role(Role::Applicant->value)
            ->where('jobs_for_you_email', true)
            ->whereNotNull('email_verified_at')
            ->whereNull('suspended_at')
            ->with(['applicantProfile:user_id,preferred_pathway', 'experiences:id,applicant_user_id,job_role', 'skills:id,applicant_user_id,skill_name', 'savedJobPosts:job_posts.id,job_title'])
            ->chunkById(200, fn (Collection $users) => $users->each($callback));
    }

    /**
     * Public posts from the last week the applicant hasn't applied to, newest first.
     *
     * @return Collection<int, JobPost>
     */
    public function recentPostsFor(User $user, ?Pathway $pathway, CarbonInterface $since): Collection
    {
        return $this->publicJobPosts()
            ->whereIn('job_posts.agency_id', $this->publicAgencyIds($pathway?->value))
            ->where('job_posts.created_at', '>=', $since)
            ->whereDoesntHave('applications', fn ($applications) => $applications->where('applicant_user_id', $user->id))
            ->with(['agency:id,agency_name,verified_at,licence_expires_on,dmw_license_number,pathway', 'subcategory:id,subcategory_name'])
            ->orderByDesc('job_posts.created_at')->orderByDesc('job_posts.id')
            ->limit(60)
            ->get();
    }
}
