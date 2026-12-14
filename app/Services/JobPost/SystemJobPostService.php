<?php

namespace App\Services\JobPost;

use App\Data\JobPost\StoreJobPostData;
use App\Data\JobPost\UpdateJobPostData;
use App\Enums\JobPostStatus;
use App\Models\Agency;
use App\Models\JobPost;
use App\Models\User;
use App\Repositories\JobPost\JobPostRepository;
use App\Repositories\JobPost\SystemJobPostRepository;
use App\Support\SystemJobPostIndexFilters;
use Illuminate\Pagination\LengthAwarePaginator;

/** Job posts of any agency, managed from the superadmin console with the agency side's own rules. */
class SystemJobPostService
{
    public function __construct(
        private SystemJobPostRepository $system,
        private JobPostRepository $posts,
        private JobPostService $jobPosts,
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
     * @return array{agencies: list<array{id: int, name: string, pathway: string}>, formData: array<int, array<string, mixed>>}
     */
    public function createFormData(): array
    {
        $agencies = $this->system->activeAgencies();

        return [
            'agencies' => array_values($agencies->map(fn (Agency $agency): array => [
                'id' => $agency->id, 'name' => $agency->agency_name, 'pathway' => $agency->pathway->value,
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
            'agencyLocked' => ['id' => $post->agency->id, 'name' => $post->agency->agency_name, 'pathway' => $post->agency->pathway->value],
        ];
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

    private function editablePost(int $id, bool $lock = false): JobPost
    {
        $post = $this->system->find($id, $lock);
        abort_if($post->status === JobPostStatus::Archived, 403, __('Archived job posts cannot be changed.'));

        return $post;
    }
}
