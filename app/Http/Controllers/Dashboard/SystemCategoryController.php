<?php

namespace App\Http\Controllers\Dashboard;

use App\Actions\Category\ManageCategoriesAction;
use App\Http\Controllers\Controller;
use App\Http\Requests\Dashboard\SaveCategoryNameRequest;
use App\Http\Requests\Dashboard\StoreCategoryRequest;
use App\Http\Resources\SystemCategoryResource;
use App\Support\Toast;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/** Job categories, managed by a superadmin. */
class SystemCategoryController extends Controller
{
    public function __construct(private ManageCategoriesAction $categories) {}

    public function index(Request $request): Response
    {
        return Inertia::render('dashboard/system/categories', [
            'categories' => SystemCategoryResource::collection($this->categories->list())->resolve($request),
        ]);
    }

    public function store(StoreCategoryRequest $request): RedirectResponse
    {
        $this->categories->create($request->user(), $request->pathway(), $request->name(), $request->ip());
        Toast::success(__('Category added.'));

        return back();
    }

    public function update(SaveCategoryNameRequest $request, int $category): RedirectResponse
    {
        $this->categories->rename($request->user(), $category, $request->name(), $request->ip());
        Toast::success(__('Category name saved.'));

        return back();
    }

    public function archive(Request $request, int $category): RedirectResponse
    {
        $this->categories->archive($request->user(), $category, $request->ip());
        Toast::success(__('Category archived.'));

        return back();
    }

    public function restore(Request $request, int $category): RedirectResponse
    {
        $this->categories->restore($request->user(), $category, $request->ip());
        Toast::success(__('Category restored.'));

        return back();
    }
}
