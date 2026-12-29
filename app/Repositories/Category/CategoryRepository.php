<?php

namespace App\Repositories\Category;

use App\Enums\Pathway;
use App\Models\JobCategory;
use App\Models\JobSubcategory;
use Illuminate\Database\Eloquent\Collection;

class CategoryRepository
{
    /** @return Collection<int, JobCategory> */
    public function all(): Collection
    {
        return JobCategory::withTrashed()->withCount('jobPosts')
            ->with(['subcategories' => fn ($query) => $query->withTrashed()->withCount('jobPosts')->orderBy('sort_order')->orderBy('id')])
            ->orderBy('sort_order')->orderBy('id')->get();
    }

    /**
     * Names are unique per pathway, so every category of the pathway is locked while one is saved.
     *
     * shortcut: an empty pathway has no row to lock, so two first saves at once rely on the unique index; both pathways are seeded.
     */
    public function lockPathway(Pathway $pathway): void
    {
        JobCategory::withTrashed()->where('pathway', $pathway)->orderBy('id')->lockForUpdate()->get(['id']);
    }

    /** The category, read after its whole pathway is locked. */
    public function findCategoryForUpdate(int $id): JobCategory
    {
        $this->lockPathway(JobCategory::withTrashed()->findOrFail($id)->pathway);

        return JobCategory::withTrashed()->findOrFail($id);
    }

    /** Locks one category, which guards the names of its subcategories. */
    public function lockCategory(int $id): JobCategory
    {
        return JobCategory::withTrashed()->lockForUpdate()->findOrFail($id);
    }

    /** The subcategory, read after its category is locked. */
    public function findSubcategoryForUpdate(int $id): JobSubcategory
    {
        $category = $this->lockCategory(JobSubcategory::withTrashed()->findOrFail($id)->job_category_id);

        return JobSubcategory::withTrashed()->findOrFail($id)->setRelation('category', $category);
    }

    public function categoryNameTaken(Pathway $pathway, string $name, ?int $exceptId = null): bool
    {
        return JobCategory::query()->where('pathway', $pathway)->whereKeyNot($exceptId)
            ->whereRaw('LOWER(category_name) = LOWER(?)', [$name])->exists();
    }

    public function subcategoryNameTaken(int $categoryId, string $name, ?int $exceptId = null): bool
    {
        return JobSubcategory::query()->where('job_category_id', $categoryId)->whereKeyNot($exceptId)
            ->whereRaw('LOWER(subcategory_name) = LOWER(?)', [$name])->exists();
    }

    public function createCategory(Pathway $pathway, string $name): JobCategory
    {
        $last = JobCategory::withTrashed()->where('pathway', $pathway)->max('sort_order');

        return JobCategory::query()->create([
            'pathway' => $pathway, 'category_name' => $name, 'sort_order' => $last === null ? 0 : $last + 1,
        ]);
    }

    public function createSubcategory(int $categoryId, string $name): JobSubcategory
    {
        $last = JobSubcategory::withTrashed()->where('job_category_id', $categoryId)->max('sort_order');

        return JobSubcategory::query()->create([
            'job_category_id' => $categoryId, 'subcategory_name' => $name, 'sort_order' => $last === null ? 0 : $last + 1,
        ]);
    }

    /** @param array<string, string> $attributes */
    public function update(JobCategory|JobSubcategory $row, array $attributes): void
    {
        $row->update($attributes);
    }

    public function archive(JobCategory|JobSubcategory $row): void
    {
        $row->delete();
    }

    public function restore(JobCategory|JobSubcategory $row): void
    {
        $row->restore();
    }
}
