<?php

namespace App\Services\Site;

use App\Models\JobPost;
use App\Models\User;
use App\Notifications\JobsForYouNotification;
use App\Repositories\Site\JobsForYouRepository;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;

/**
 * Picks up to 6 jobs from the last 7 days for each opted-in applicant and emails them.
 * shortcut: plain text matching on past roles, skills and saved jobs; swap in AI ranking later.
 */
class JobsForYouService
{
    public const MAX_JOBS = 6;

    public const DAYS = 7;

    public function __construct(private JobsForYouRepository $repository) {}

    /** @return int How many emails went out. */
    public function sendAll(): int
    {
        $sent = 0;
        $since = now()->subDays(self::DAYS);

        $this->repository->eachRecipient(function (User $user) use ($since, &$sent): void {
            $posts = $this->repository->recentPostsFor($user, $user->applicantProfile?->preferred_pathway, $since);
            $picks = $this->pick($user, $posts);

            // Nothing new this week: skip rather than send an empty email.
            if ($picks['recommended'] === [] && $picks['new'] === []) {
                return;
            }

            $user->notify(new JobsForYouNotification($picks['recommended'], $picks['new']));
            $sent++;
        });

        return $sent;
    }

    /**
     * Matching jobs first, each with why it was picked; the newest others fill the rest.
     *
     * @param  Collection<int, JobPost>  $posts
     * @return array{recommended: list<array{post: JobPost, reason: string}>, new: list<JobPost>}
     */
    public function pick(User $user, Collection $posts): array
    {
        $signals = collect()
            ->merge($user->experiences->map(fn ($experience) => [$experience->job_role, __('You worked as :role', ['role' => $experience->job_role])]))
            ->merge($user->skills->map(fn ($skill) => [$skill->skill_name, __('Matches your skill: :skill', ['skill' => $skill->skill_name])]))
            ->merge($user->savedJobPosts->map(fn (JobPost $saved) => [$saved->job_title, __('Like a job you saved')]))
            ->filter(fn (array $signal): bool => mb_strlen(trim((string) $signal[0])) >= 3);

        $recommended = [];
        $new = [];

        foreach ($posts as $post) {
            $haystack = Str::lower($post->job_title.' '.$post->subcategory?->subcategory_name);
            $match = $signals->first(function (array $signal) use ($haystack, $post): bool {
                $term = Str::lower(trim($signal[0]));

                return str_contains($haystack, $term) || str_contains($term, Str::lower($post->job_title));
            });

            if ($match !== null) {
                $recommended[] = ['post' => $post, 'reason' => $match[1]];
            } else {
                $new[] = $post;
            }
        }

        $recommended = array_slice($recommended, 0, self::MAX_JOBS);
        $new = array_slice($new, 0, self::MAX_JOBS - count($recommended));

        return ['recommended' => $recommended, 'new' => $new];
    }
}
