<?php

namespace App\Http\Resources;

use App\Models\JobCategory;
use App\Models\JobSubcategory;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin JobCategory */
class SystemCategoryResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'pathway' => $this->pathway->value,
            'name' => $this->category_name,
            'archived' => $this->trashed(),
            'job_posts_count' => $this->job_posts_count,
            'subcategories' => $this->subcategories->map(fn (JobSubcategory $subcategory): array => [
                'id' => $subcategory->id,
                'name' => $subcategory->subcategory_name,
                'archived' => $subcategory->trashed(),
                'job_posts_count' => $subcategory->job_posts_count,
            ])->all(),
        ];
    }
}
