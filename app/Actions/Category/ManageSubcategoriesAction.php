<?php

namespace App\Actions\Category;

use App\Models\User;
use App\Services\Category\CategoryService;
use Illuminate\Support\Facades\DB;

/** The superadmin Categories page: add, rename, archive and restore a category's subcategories. */
class ManageSubcategoriesAction
{
    public function __construct(private CategoryService $service) {}

    public function create(User $actor, int $categoryId, string $name, ?string $ipAddress): void
    {
        DB::transaction(fn () => $this->service->createSubcategory($actor, $categoryId, $name, $ipAddress));
    }

    public function rename(User $actor, int $id, string $name, ?string $ipAddress): void
    {
        DB::transaction(fn () => $this->service->renameSubcategory($actor, $id, $name, $ipAddress));
    }

    public function archive(User $actor, int $id, ?string $ipAddress): void
    {
        DB::transaction(fn () => $this->service->archiveSubcategory($actor, $id, $ipAddress));
    }

    public function restore(User $actor, int $id, ?string $ipAddress): void
    {
        DB::transaction(fn () => $this->service->restoreSubcategory($actor, $id, $ipAddress));
    }
}
