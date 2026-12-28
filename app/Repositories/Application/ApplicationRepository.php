<?php

namespace App\Repositories\Application;

use App\Enums\ApplicationSort;
use App\Enums\ApplicationStage;
use App\Enums\DataScope;
use App\Models\ApplicantDocument;
use App\Models\Application;
use App\Models\User;
use App\Support\ApplicationIndexFilters;
use App\Support\DataScopeResolver;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\LazyCollection;

class ApplicationRepository
{
    public function findVisibleOrFail(User $user, int $id): Application
    {
        return Application::query()->visibleTo($user)->with($this->detailRelations())->findOrFail($id);
    }

    /**
     * The applications either side of this one in the default (newest first) list.
     *
     * @return array{previous: int|null, next: int|null}
     */
    public function neighbourIds(User $user, Application $application): array
    {
        $newer = fn (Builder $query) => $query->where('submitted_at', '>', $application->submitted_at)
            ->orWhere(fn (Builder $query) => $query->where('submitted_at', $application->submitted_at)->where('id', '>', $application->id));
        $older = fn (Builder $query) => $query->where('submitted_at', '<', $application->submitted_at)
            ->orWhere(fn (Builder $query) => $query->where('submitted_at', $application->submitted_at)->where('id', '<', $application->id));

        return [
            'previous' => Application::query()->visibleTo($user)->where($newer)->orderBy('submitted_at')->orderBy('id')->value('id'),
            'next' => Application::query()->visibleTo($user)->where($older)->orderByDesc('submitted_at')->orderByDesc('id')->value('id'),
        ];
    }

    public function findVisibleForUpdate(User $user, int $id): Application
    {
        return Application::query()->visibleTo($user)->lockForUpdate()->findOrFail($id);
    }

    /** The applicant's own application for a job post; there is at most one. */
    public function findOwnForUpdate(User $applicant, int $jobId): Application
    {
        return Application::query()->where('applicant_user_id', $applicant->id)->where('job_post_id', $jobId)
            ->lockForUpdate()->firstOrFail();
    }

    /** Only files sent with the application; the applicant's other profile files stay private. */
    public function findVisibleDocument(Application $application, int $documentId): ?ApplicantDocument
    {
        if ($application->resume_document_id === $documentId) {
            return $application->resumeDocument;
        }

        return $application->supportingDocuments->firstWhere('id', $documentId);
    }

    /** @return array<int|string, mixed> */
    private function detailRelations(): array
    {
        return [
            'applicant.applicantProfile',
            'supportingDocuments',
            'resumeDocument',
            'jobPost.employer',
            'jobPost.agency',
            'jobPost.poster',
            'jobPost.subcategory.category',
            'jobPost.languages',
            'jobPost.requiredDocuments',
            'jobPost.questions' => fn ($query) => $query->withTrashed()->orderBy('sort_order'),
            'answers.question',
            'stageHistory' => fn ($query) => $query->orderBy('created_at')->orderBy('id'),
            'stageHistory.changedBy:id,name',
            'interviews' => fn ($query) => $query->orderByDesc('scheduled_at')->orderByDesc('id'),
        ];
    }

    /** @return LazyCollection<int, Application> */
    public function exportForUser(User $user, ApplicationIndexFilters $filters): LazyCollection
    {
        return $this->filteredForUser($user, $filters)
            ->with(['applicant:id,name,email', 'applicant.applicantProfile:user_id,phone_number,current_location', 'jobPost.agency:id,agency_name'])
            ->lazy(500);
    }

    /** @return LengthAwarePaginator<int, Application> */
    public function paginateForUser(User $user, ApplicationIndexFilters $filters): LengthAwarePaginator
    {
        $query = $this->filteredForUser($user, $filters);

        $results = $query->paginate($filters->perPage, page: $filters->page)->withQueryString();

        if ($results->currentPage() > $results->lastPage()) {
            $results = $query->paginate($filters->perPage, page: $results->lastPage(), total: $results->total())->withQueryString();
        }

        return $results;
    }

    /** @return Builder<Application> */
    private function filteredForUser(User $user, ApplicationIndexFilters $filters): Builder
    {
        // Only a viewer who sees every Agency has an Agency column to fill and search.
        $seesAllAgencies = DataScopeResolver::for($user) === DataScope::All;
        $query = Application::query()->visibleTo($user)
            ->with(['applicant:id,name', 'jobPost:id,job_title,job_order_number,employer_id,agency_id', 'jobPost.employer:id,employer_name'])
            ->when($seesAllAgencies, fn (Builder $query) => $query->with('jobPost.agency:id,agency_name'));

        if ($filters->stage !== null) {
            $query->where('applications.stage', $filters->stage->value);
        }

        if ($filters->q !== null) {
            $pattern = '%'.addcslashes($filters->q, '%_\\').'%';
            $query->where(function (Builder $search) use ($pattern, $seesAllAgencies): void {
                $search->whereHas('applicant', fn (Builder $applicants) => $this->searchColumn($applicants, 'users.name', $pattern))
                    ->orWhereHas('jobPost', fn (Builder $posts) => $this->searchColumn($posts, 'job_posts.job_title', $pattern))
                    ->orWhereHas('jobPost', fn (Builder $posts) => $this->searchColumn($posts, 'job_posts.job_order_number', $pattern))
                    ->when($seesAllAgencies, fn (Builder $search) => $search
                        ->orWhereHas('jobPost.agency', fn (Builder $agencies) => $this->searchColumn($agencies, 'agencies.agency_name', $pattern)));
            });
        }

        match ($filters->sort) {
            ApplicationSort::Newest => $query->orderByDesc('applications.submitted_at'),
            ApplicationSort::Oldest => $query->orderBy('applications.submitted_at'),
        };
        $query->orderByDesc('applications.id');

        return $query;
    }

    /** @return array{total_applicants: int, new_today: int, reviewed: int, shortlisted: int} */
    public function kpisForUser(User $user): array
    {
        $today = now(config('app.local_timezone'));
        $applications = Application::query()->visibleTo($user)->toBase()
            ->selectRaw('COUNT(*) AS total_applicants')
            ->selectRaw('SUM(CASE WHEN submitted_at BETWEEN ? AND ? THEN 1 ELSE 0 END) AS new_today', [
                $today->copy()->startOfDay()->utc(), $today->copy()->endOfDay()->utc(),
            ])
            ->selectRaw('SUM(CASE WHEN stage = ? THEN 1 ELSE 0 END) AS reviewed', [ApplicationStage::Reviewed->value])
            ->selectRaw('SUM(CASE WHEN stage = ? THEN 1 ELSE 0 END) AS shortlisted', [ApplicationStage::Shortlisted->value])
            ->first();

        return [
            'total_applicants' => (int) $applications->total_applicants,
            'new_today' => (int) $applications->new_today,
            'reviewed' => (int) $applications->reviewed,
            'shortlisted' => (int) $applications->shortlisted,
        ];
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
