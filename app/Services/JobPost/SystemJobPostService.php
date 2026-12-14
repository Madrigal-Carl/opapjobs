<?php

namespace App\Services\JobPost;

use App\Data\JobPost\JobPostDuplicateData;
use App\Data\JobPost\StoreJobPostData;
use App\Data\JobPost\UpdateJobPostData;
use App\Enums\JobPostStatus;
use App\Models\Agency;
use App\Models\JobPost;
use App\Models\User;
use App\Repositories\AuditLogRepository;
use App\Repositories\JobPost\JobPostRepository;
use App\Repositories\JobPost\SystemJobPostRepository;
use App\Support\SystemJobPostIndexFilters;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/** Job posts of any agency, managed from the superadmin console with the agency side's own rules. */
class SystemJobPostService
{
    public function __construct(
        private SystemJobPostRepository $system,
        private JobPostRepository $posts,
        private JobPostService $jobPosts,
        private AuditLogRepository $audit,
    ) {}

    /** @return LengthAwarePaginator<int, JobPost> */
    public function list(SystemJobPostIndexFilters $filters): LengthAwarePaginator
    {
        return $this->system->paginate($filters);
    }

    /** @return array{total: int, active: int, expired: int, closed: int, archived: int} */
    public function kpis(): array
    {
        return $this->system->kpis();
    }

    /** @return list<array{id: int, name: string}> */
    public function agencyOptions(): array
    {
        return $this->system->agencyOptions();
    }

    /**
     * shortcut: sends every active agency's categories and employers at once, load them per agency once agencies number in the hundreds.
     *
     * @return array{agencies: list<array{id: int, name: string, pathway: string, headquarters_city: ?string}>, formData: array<int, array<string, mixed>>}
     */
    public function createFormData(): array
    {
        $agencies = $this->system->activeAgencies();

        return [
            'agencies' => array_values($agencies->map(fn (Agency $agency): array => [
                'id' => $agency->id, 'name' => $agency->agency_name, 'pathway' => $agency->pathway->value,
                'headquarters_city' => $agency->headquarters_city,
            ])->all()),
            'formData' => $agencies->mapWithKeys(fn (Agency $agency): array => [$agency->id => $this->jobPosts->formDataForAgency($agency)])->all(),
        ];
    }

    /** @return array<string, mixed> */
    public function editFormData(int $id): array
    {
        $post = $this->editablePost($id);

        return [
            ...$this->jobPosts->formDataForAgency($post->agency),
            'jobPost' => $this->posts->formValues($post),
            'agencyLocked' => [
                'id' => $post->agency->id, 'name' => $post->agency->agency_name, 'pathway' => $post->agency->pathway->value,
                'headquarters_city' => $post->agency->headquarters_city,
            ],
        ];
    }

    /**
     * Possible duplicates in the agency picked on Add, or in the edited post's own agency (suspended or not).
     *
     * @return list<array{id: int, job_title: string, created_at: ?string, display_status: string}>
     */
    public function duplicates(User $actor, ?int $agencyId, JobPostDuplicateData $data): array
    {
        $agencyId = $data->excludeId === null ? (int) $agencyId : $this->system->find($data->excludeId)->agency_id;

        return $this->posts->findDuplicates($actor, $agencyId, $data->employerId, Str::lower(Str::squish($data->title)), $data->subcategoryId, $data->excludeId);
    }

    /** @return array<string, mixed> */
    public function details(int $id): array
    {
        return $this->system->details($id);
    }

    public function create(User $actor, int $agencyId, StoreJobPostData $data): JobPost
    {
        return $this->jobPosts->createFor($actor, $this->system->findActiveAgency($agencyId), $data);
    }

    /** The superadmin may edit a suspended agency's post; only archived posts are locked. */
    public function update(User $actor, int $id, UpdateJobPostData $data): JobPost
    {
        return $this->jobPosts->updatePost($actor, $this->editablePost($id, lock: true), $data);
    }

    /**
     * Close, reopen, archive or restore, also for a suspended agency's post. Reopening needs a closing date that
     * hasn't passed; restoring returns the post to pending, so its date decides whether it shows Active or Expired.
     * Any other action, or one that doesn't fit the current status, is a validation error on `action`.
     */
    public function changeStatus(User $actor, int $id, string $action, ?string $closingDate, string $ipAddress): JobPost
    {
        $post = $this->system->find($id, lock: true);
        $status = $post->status;

        [$attributes, $audit] = match (true) {
            $action === 'close' && $status === JobPostStatus::Pending => [['status' => JobPostStatus::Closed], 'closed'],
            $action === 'reopen' && ($status === JobPostStatus::Closed || $post->display_status->value === 'expired') => [['status' => JobPostStatus::Pending, 'closing_date' => $closingDate ?? $post->closing_date?->toDateString()], 'opened'],
            $action === 'archive' && $status !== JobPostStatus::Archived => [['status' => JobPostStatus::Archived], 'archived'],
            $action === 'restore' && $status === JobPostStatus::Archived => [['status' => JobPostStatus::Pending], 'restored'],
            default => throw ValidationException::withMessages(['action' => __('That change doesn’t fit this job post’s status.')]),
        };

        $date = $attributes['closing_date'] ?? null;
        if ($audit === 'opened' && $date !== null && $date < now(config('app.timezone'))->toDateString()) {
            throw ValidationException::withMessages(['closing_date' => __('Set a new closing date.')]);
        }

        $this->posts->update($post, $attributes);
        $this->audit->recordJobPostChange($post, $actor, $audit, $ipAddress);

        return $post;
    }

    private function editablePost(int $id, bool $lock = false): JobPost
    {
        $post = $this->system->find($id, $lock);
        abort_if($post->status === JobPostStatus::Archived, 403, __('Archived job posts cannot be changed.'));

        return $post;
    }
}
