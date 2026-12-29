<?php

namespace App\Services\Applicant;

use App\Models\User;
use App\Repositories\Applicant\ApplicantDirectoryRepository;
use App\Repositories\AuditLogRepository;
use App\Support\ApplicantIndexFilters;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Pagination\LengthAwarePaginator;

class ApplicantDirectoryService
{
    public function __construct(private ApplicantDirectoryRepository $directory, private AuditLogRepository $audit) {}

    /** @return LengthAwarePaginator<int, User> */
    public function list(User $viewer, ApplicantIndexFilters $filters): LengthAwarePaginator
    {
        return $this->directory->paginate($viewer->id, $filters);
    }

    /** @return array{profiles: int, available_now: int, landbased: int, seabased: int, saved: int} */
    public function kpis(User $viewer): array
    {
        return $this->directory->kpis($viewer->id);
    }

    /**
     * The profile with its neighbours and saved state, or null when the
     * applicant hides it, is archived or suspended, or is not an applicant. Who opened it is recorded.
     *
     * @return array{profile: User, neighbours: array{previous: int|null, next: int|null}, saved: bool}|null
     */
    public function show(User $viewer, int $userId, ApplicantIndexFilters $filters, ?string $ipAddress): ?array
    {
        $profile = $this->directory->profile($userId);

        if ($profile === null) {
            return null;
        }

        $this->audit->recordView($viewer, 'applicant.viewed', $profile, $ipAddress);

        return [
            'profile' => $profile,
            'neighbours' => $this->directory->neighbourIds($viewer->id, $userId, $filters),
            'saved' => $this->directory->isSaved($viewer->id, $userId),
        ];
    }

    /** Storage path of the photo of an applicant staff may view, or null. */
    public function photoPath(int $userId): ?string
    {
        return $this->directory->photoPath($userId);
    }

    /** Saving needs a visible applicant; unsaving always works, so a hidden one can be dropped. */
    public function setSaved(User $viewer, int $userId, bool $saved): void
    {
        if (! $saved) {
            $this->directory->unsave($viewer->id, $userId);

            return;
        }

        if (! $this->directory->isVisible($userId)) {
            throw (new ModelNotFoundException)->setModel(User::class, [$userId]);
        }

        $this->directory->save($viewer->id, $userId);
    }
}
