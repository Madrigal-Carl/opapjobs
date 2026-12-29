<?php

namespace App\Actions\Category;

use App\Enums\Pathway;
use App\Models\JobCategory;
use App\Models\User;
use App\Services\Category\CategoryService;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;

/** The superadmin Categories page: list, add, rename, archive and restore job categories. */
class ManageCategoriesAction
{
    public function __construct(private CategoryService $service) {}

    /** @return Collection<int, JobCategory> */
    public function list(): Collection
    {
        return $this->service->list();
    }

    public function create(User $actor, Pathway $pathway, string $name, ?string $ipAddress): void
    {
        DB::transaction(fn () => $this->service->createCategory($actor, $pathway, $name, $ipAddress));
    }

    public function rename(User $actor, int $id, string $name, ?string $ipAddress): void
    {
        DB::transaction(fn () => $this->service->renameCategory($actor, $id, $name, $ipAddress));
    }

    public function archive(User $actor, int $id, ?string $ipAddress): void
    {
        DB::transaction(fn () => $this->service->archiveCategory($actor, $id, $ipAddress));
    }

    public function restore(User $actor, int $id, ?string $ipAddress): void
    {
        DB::transaction(fn () => $this->service->restoreCategory($actor, $id, $ipAddress));
    }
}
