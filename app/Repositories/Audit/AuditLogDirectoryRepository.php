<?php

namespace App\Repositories\Audit;

use App\Models\Agency;
use App\Models\AgencyReview;
use App\Models\Application;
use App\Models\ApplicationInterview;
use App\Models\AuditLog;
use App\Models\JobCategory;
use App\Models\JobPost;
use App\Models\JobSubcategory;
use App\Models\Scopes\VisibleReviewScope;
use App\Models\User;
use App\Repositories\Site\Concerns\SearchesPublicText;
use App\Support\AuditLogIndexFilters;
use App\Support\AuditLogWording;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Relations\MorphTo;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\LazyCollection;

/** Reads the audit log for superadmins. Entries are written by AuditLogRepository. */
class AuditLogDirectoryRepository
{
    use SearchesPublicText;

    /** Subjects whose own name can be searched without going through another table. */
    private const SEARCHABLE_SUBJECTS = [
        User::class => 'name',
        Agency::class => 'agency_name',
        JobPost::class => 'job_title',
        JobCategory::class => 'category_name',
        JobSubcategory::class => 'subcategory_name',
    ];

    /** @return LengthAwarePaginator<int, AuditLog> */
    public function paginate(AuditLogIndexFilters $filters): LengthAwarePaginator
    {
        return $this->filtered($filters)->orderByDesc('created_at')->orderByDesc('id')
            ->paginate($filters->perPage, ['*'], 'page', $filters->page);
    }

    /**
     * Read by id, so entries written during the download can't shift or repeat rows.
     *
     * @return LazyCollection<int, AuditLog>
     */
    public function export(AuditLogIndexFilters $filters): LazyCollection
    {
        return $this->filtered($filters)->lazyByIdDesc(500);
    }

    /** @return Builder<AuditLog> */
    private function filtered(AuditLogIndexFilters $filters): Builder
    {
        $query = AuditLog::query()->with(['actor.roles', 'subject' => function (MorphTo $subject): void {
            $subject->constrain([AgencyReview::class => fn (Builder $reviews) => $reviews->withoutGlobalScope(VisibleReviewScope::class)])
                ->morphWith([
                    User::class => ['roles', 'applicantProfile:user_id,is_visible_to_agencies'],
                    Application::class => ['applicant:id,name,deleted_at', 'jobPost:id,job_title'],
                    ApplicationInterview::class => ['application.applicant:id,name,deleted_at', 'application.jobPost:id,job_title'],
                    AgencyReview::class => ['agency:id,agency_name,deleted_at'],
                ]);
        }]);

        if ($filters->subject !== 'all') {
            $query->where('subject_type', AuditLogWording::SUBJECTS[$filters->subject])
                ->whereNotIn('action', AuditLogWording::ACTIONS_WITHOUT_SUBJECT);
        }

        if ($filters->action === 'all') {
            $query->changesOnly();
        } else {
            $verbs = AuditLogWording::ACTION_GROUPS[$filters->action];
            $query->where(function (Builder $actions) use ($verbs): void {
                $actions->whereIn('action', $verbs);
                foreach ($verbs as $verb) {
                    $actions->orWhereLike('action', '%.'.$verb);
                }
            });
        }

        if ($filters->q !== null) {
            $pattern = $this->likePattern($filters->q);
            $query->where(function (Builder $search) use ($pattern): void {
                $people = User::withTrashed()->select('id');
                $this->whereContains($people, 'name', $pattern);
                $search->whereIn('actor_user_id', $people);

                foreach (self::SEARCHABLE_SUBJECTS as $class => $column) {
                    $records = $class::query()->withoutGlobalScopes()->select('id')
                        ->whereRaw("LOWER({$column}) LIKE ? ESCAPE '\\'", [$pattern]);
                    $search->orWhere(fn (Builder $subject) => $subject->where('subject_type', $class)->whereIn('subject_id', $records));
                }
            });
        }

        return $query
            ->when($filters->startsAt(), fn (Builder $logs, $start) => $logs->where('created_at', '>=', $start))
            ->when($filters->endsBefore(), fn (Builder $logs, $end) => $logs->where('created_at', '<', $end));
    }
}
