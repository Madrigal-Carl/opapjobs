<?php

namespace App\Services\Employer;

use App\Data\Employer\StoreEmployerData;
use App\Exceptions\Employer\DuplicateEmployerException;
use App\Models\Employer;
use App\Models\User;
use App\Repositories\Employer\EmployerRepository;
use App\Services\AgencyService;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\UniqueConstraintViolationException;

class EmployerService
{
    public function __construct(private AgencyService $agencies, private EmployerRepository $employers) {}

    public function create(User $user, StoreEmployerData $data): Employer
    {
        $agency = $this->agencies->forPosting($user);
        if ($this->employers->nameExists($agency->id, $data->name)) {
            throw new DuplicateEmployerException;
        }

        try {
            return $this->employers->create([
                'agency_id' => $agency->id, 'employer_name' => $data->name,
                'employer_location' => $data->location, 'employer_license_number' => $data->licenseNumber,
            ]);
        } catch (UniqueConstraintViolationException) {
            throw new DuplicateEmployerException;
        }
    }

    /** @return Collection<int, Employer> */
    public function list(User $user): Collection
    {
        return $this->employers->forAgency((int) $user->agency_id);
    }

    /** Job posts show the new details at once. */
    public function update(User $user, int $employerId, StoreEmployerData $data): void
    {
        $employer = $this->employers->findForUpdate($this->agencies->forPosting($user)->id, $employerId);
        if ($this->employers->nameExists($employer->agency_id, $data->name, $employer->id)) {
            throw new DuplicateEmployerException;
        }

        try {
            $employer->update([
                'employer_name' => $data->name, 'employer_location' => $data->location, 'employer_license_number' => $data->licenseNumber,
            ]);
        } catch (UniqueConstraintViolationException) {
            throw new DuplicateEmployerException;
        }
    }

    /** New job posts can't pick it any more; posts that already use it keep it. */
    public function archive(User $user, int $employerId): void
    {
        $this->employers->findForUpdate($this->agencies->forPosting($user)->id, $employerId)->delete();
    }
}
