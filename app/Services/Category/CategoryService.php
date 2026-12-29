<?php

namespace App\Services\Category;

use App\Enums\Pathway;
use App\Models\JobCategory;
use App\Models\JobSubcategory;
use App\Models\User;
use App\Repositories\AuditLogRepository;
use App\Repositories\Category\CategoryRepository;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Validation\ValidationException;

/** The job categories and subcategories agencies file their posts under. Archived rows are kept, never deleted. */
class CategoryService
{
    public function __construct(private CategoryRepository $categories, private AuditLogRepository $audit) {}

    /** @return Collection<int, JobCategory> */
    public function list(): Collection
    {
        return $this->categories->all();
    }

    public function createCategory(User $actor, Pathway $pathway, string $name, ?string $ipAddress): void
    {
        $this->categories->lockPathway($pathway);
        $this->ensureCategoryNameFree($pathway, $name);

        $category = $this->categories->createCategory($pathway, $name);
        $this->audit->record($actor, 'category.created', $category, ['name' => $name], $ipAddress);
    }

    public function renameCategory(User $actor, int $id, string $name, ?string $ipAddress): void
    {
        $category = $this->categories->findCategoryForUpdate($id);
        $this->ensureActive($category);
        $from = $category->category_name;

        if ($from === $name) {
            return;
        }

        $this->ensureCategoryNameFree($category->pathway, $name, $id);
        $this->categories->update($category, ['category_name' => $name]);
        $this->audit->record($actor, 'category.renamed', $category, ['from' => $from, 'to' => $name], $ipAddress);
    }

    public function archiveCategory(User $actor, int $id, ?string $ipAddress): void
    {
        $category = $this->categories->findCategoryForUpdate($id);

        if (! $category->trashed()) {
            $this->categories->archive($category);
            $this->audit->record($actor, 'category.archived', $category, ['name' => $category->category_name], $ipAddress);
        }
    }

    public function restoreCategory(User $actor, int $id, ?string $ipAddress): void
    {
        $category = $this->categories->findCategoryForUpdate($id);

        if ($category->trashed()) {
            $this->ensureCategoryNameFree($category->pathway, $category->category_name);
            $this->categories->restore($category);
            $this->audit->record($actor, 'category.restored', $category, ['name' => $category->category_name], $ipAddress);
        }
    }

    public function createSubcategory(User $actor, int $categoryId, string $name, ?string $ipAddress): void
    {
        $this->ensureActive($this->categories->lockCategory($categoryId));
        $this->ensureSubcategoryNameFree($categoryId, $name);

        $subcategory = $this->categories->createSubcategory($categoryId, $name);
        $this->audit->record($actor, 'subcategory.created', $subcategory, ['name' => $name], $ipAddress);
    }

    public function renameSubcategory(User $actor, int $id, string $name, ?string $ipAddress): void
    {
        $subcategory = $this->categories->findSubcategoryForUpdate($id);
        $this->ensureActive($subcategory);
        $from = $subcategory->subcategory_name;

        if ($from === $name) {
            return;
        }

        $this->ensureSubcategoryNameFree($subcategory->job_category_id, $name, $id);
        $this->categories->update($subcategory, ['subcategory_name' => $name]);
        $this->audit->record($actor, 'subcategory.renamed', $subcategory, ['from' => $from, 'to' => $name], $ipAddress);
    }

    public function archiveSubcategory(User $actor, int $id, ?string $ipAddress): void
    {
        $subcategory = $this->categories->findSubcategoryForUpdate($id);

        if (! $subcategory->trashed()) {
            $this->categories->archive($subcategory);
            $this->audit->record($actor, 'subcategory.archived', $subcategory, ['name' => $subcategory->subcategory_name], $ipAddress);
        }
    }

    public function restoreSubcategory(User $actor, int $id, ?string $ipAddress): void
    {
        $subcategory = $this->categories->findSubcategoryForUpdate($id);

        if ($subcategory->trashed()) {
            $this->ensureActive($subcategory->category);
            $this->ensureSubcategoryNameFree($subcategory->job_category_id, $subcategory->subcategory_name);
            $this->categories->restore($subcategory);
            $this->audit->record($actor, 'subcategory.restored', $subcategory, ['name' => $subcategory->subcategory_name], $ipAddress);
        }
    }

    private function ensureActive(JobCategory|JobSubcategory $row): void
    {
        if ($row->trashed()) {
            throw ValidationException::withMessages(['name' => $row instanceof JobCategory
                ? __('This category is archived. Restore it first.')
                : __('This sub-category is archived. Restore it first.')]);
        }
    }

    private function ensureCategoryNameFree(Pathway $pathway, string $name, ?int $exceptId = null): void
    {
        if ($this->categories->categoryNameTaken($pathway, $name, $exceptId)) {
            throw ValidationException::withMessages(['name' => __('A category named :name already exists in :pathway.', [
                'name' => $name, 'pathway' => $pathway === Pathway::Landbased ? __('Land-based') : __('Sea-based'),
            ])]);
        }
    }

    private function ensureSubcategoryNameFree(int $categoryId, string $name, ?int $exceptId = null): void
    {
        if ($this->categories->subcategoryNameTaken($categoryId, $name, $exceptId)) {
            throw ValidationException::withMessages(['name' => __('A sub-category named :name already exists here.', ['name' => $name])]);
        }
    }
}
