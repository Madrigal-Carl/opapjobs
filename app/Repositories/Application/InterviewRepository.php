<?php

namespace App\Repositories\Application;

use App\Enums\DataScope;
use App\Enums\InterviewReply;
use App\Enums\InterviewSort;
use App\Enums\InterviewStatus;
use App\Models\Application;
use App\Models\ApplicationInterview;
use App\Models\User;
use App\Support\DataScopeResolver;
use App\Support\InterviewIndexFilters;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;

class InterviewRepository
{
    public function findVisibleForUpdate(User $user, int $id): ApplicationInterview
    {
        return $this->visibleTo($user)->lockForUpdate()->findOrFail($id);
    }

    public function findOwnForUpdate(User $applicant, int $id): ApplicationInterview
    {
        return ApplicationInterview::query()
            ->whereIn('application_id', Application::query()->where('applicant_user_id', $applicant->id)->select('id'))
            ->lockForUpdate()->findOrFail($id);
    }

    public function recordReply(ApplicationInterview $interview, InterviewReply $reply, ?string $note): void
    {
        $interview->update(['applicant_reply' => $reply, 'applicant_reply_note' => $note, 'applicant_replied_at' => now()]);
    }

    /** @param array<string, mixed> $attributes */
    public function create(Application $application, User $user, array $attributes): ApplicationInterview
    {
        return $application->interviews()->create([
            ...$attributes, 'status' => InterviewStatus::Scheduled, 'scheduled_by_user_id' => $user->id,
        ]);
    }

    public function setStatus(ApplicationInterview $interview, User $user, InterviewStatus $status, ?string $cancellationReason = null): void
    {
        $interview->update([
            'status' => $status, 'cancellation_reason' => $cancellationReason,
            'status_changed_by_user_id' => $user->id, 'status_changed_at' => now(),
        ]);
    }

    /** @return Collection<int, ApplicationInterview> */
    public function scheduledFor(Application $application): Collection
    {
        return $application->interviews()->where('status', InterviewStatus::Scheduled->value)->lockForUpdate()->get();
    }

    /** Moves the application's still-scheduled interviews to the given status; returns how many changed. */
    public function closeScheduled(Application $application, User $user, InterviewStatus $status): int
    {
        return $application->interviews()->where('status', InterviewStatus::Scheduled->value)
            ->update(['status' => $status->value, 'status_changed_by_user_id' => $user->id, 'status_changed_at' => now(), 'updated_at' => now()]);
    }

    /** @return LengthAwarePaginator<int, ApplicationInterview> */
    public function paginateForUser(User $user, InterviewIndexFilters $filters): LengthAwarePaginator
    {
        // Only a viewer who sees every Agency has an Agency column to fill and search.
        $seesAllAgencies = DataScopeResolver::for($user) === DataScope::All;
        $query = $this->visibleTo($user)->with([
            'application:id,job_post_id,applicant_user_id,stage', 'application.applicant:id,name',
            'application.jobPost:id,job_title,job_order_number,agency_id',
        ])->when($seesAllAgencies, fn (Builder $query) => $query->with('application.jobPost.agency:id,agency_name'));

        if ($filters->status !== null) {
            $query->where('application_interviews.status', $filters->status->value);
        }

        if ($filters->q !== null) {
            $pattern = '%'.addcslashes($filters->q, '%_\\').'%';
            $query->whereHas('application', fn (Builder $applications) => $applications->where(function (Builder $search) use ($pattern, $seesAllAgencies): void {
                $search->whereHas('applicant', fn (Builder $applicants) => $this->searchColumn($applicants, 'users.name', $pattern))
                    ->orWhereHas('jobPost', fn (Builder $posts) => $this->searchColumn($posts, 'job_posts.job_title', $pattern))
                    ->orWhereHas('jobPost', fn (Builder $posts) => $this->searchColumn($posts, 'job_posts.job_order_number', $pattern))
                    ->when($seesAllAgencies, fn (Builder $search) => $search
                        ->orWhereHas('jobPost.agency', fn (Builder $agencies) => $this->searchColumn($agencies, 'agencies.agency_name', $pattern)));
            }));
        }

        match ($filters->sort) {
            // Still-scheduled slots first, soonest (including overdue ones awaiting an outcome) first; the rest newest first.
            InterviewSort::Upcoming => $query
                ->orderByRaw('CASE WHEN application_interviews.status = ? THEN 0 ELSE 1 END', [InterviewStatus::Scheduled->value])
                ->orderByRaw('CASE WHEN application_interviews.status = ? THEN application_interviews.scheduled_at ELSE NULL END ASC', [InterviewStatus::Scheduled->value])
                ->orderByDesc('application_interviews.scheduled_at'),
            InterviewSort::Newest => $query->orderByDesc('application_interviews.scheduled_at'),
            InterviewSort::Oldest => $query->orderBy('application_interviews.scheduled_at'),
        };
        $query->orderByDesc('application_interviews.id');

        $results = $query->paginate($filters->perPage, page: $filters->page)->withQueryString();

        if ($results->currentPage() > $results->lastPage()) {
            $results = $query->paginate($filters->perPage, page: $results->lastPage(), total: $results->total())->withQueryString();
        }

        return $results;
    }

    /** @return array{today: int, upcoming: int, attended: int, not_attended: int} */
    public function kpisForUser(User $user): array
    {
        $today = now(config('app.local_timezone'));
        $scheduled = InterviewStatus::Scheduled->value;
        $counts = $this->visibleTo($user)->toBase()
            ->selectRaw('SUM(CASE WHEN status = ? AND scheduled_at BETWEEN ? AND ? THEN 1 ELSE 0 END) AS today', [
                $scheduled, $today->copy()->startOfDay()->utc(), $today->copy()->endOfDay()->utc(),
            ])
            ->selectRaw('SUM(CASE WHEN status = ? AND scheduled_at >= ? THEN 1 ELSE 0 END) AS upcoming', [$scheduled, now()])
            ->selectRaw('SUM(CASE WHEN status = ? THEN 1 ELSE 0 END) AS attended', [InterviewStatus::Attended->value])
            ->selectRaw('SUM(CASE WHEN status = ? THEN 1 ELSE 0 END) AS not_attended', [InterviewStatus::NotAttended->value])
            ->first();

        return [
            'today' => (int) $counts->today, 'upcoming' => (int) $counts->upcoming,
            'attended' => (int) $counts->attended, 'not_attended' => (int) $counts->not_attended,
        ];
    }

    /** @return Builder<ApplicationInterview> */
    private function visibleTo(User $user): Builder
    {
        return ApplicationInterview::query()
            ->whereIn('application_interviews.application_id', Application::query()->visibleTo($user)->select('applications.id'));
    }

    /**
     * @param  Builder<covariant Model>  $query
     * @param  literal-string  $column
     */
    private function searchColumn(Builder $query, string $column, string $pattern): void
    {
        // SQLite has no default LIKE escape character, and whereLike cannot accept an ESCAPE clause.
        if (DB::getDriverName() === 'sqlite') {
            $query->whereRaw("{$column} LIKE ? ESCAPE '\\'", [$pattern]);

            return;
        }

        $query->whereLike($column, $pattern, caseSensitive: false);
    }
}
