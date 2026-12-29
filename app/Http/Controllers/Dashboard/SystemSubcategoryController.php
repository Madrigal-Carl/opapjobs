<?php

namespace App\Http\Controllers\Dashboard;

use App\Actions\Category\ManageSubcategoriesAction;
use App\Http\Controllers\Controller;
use App\Http\Requests\Dashboard\SaveCategoryNameRequest;
use App\Support\Toast;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

/** Job subcategories, managed by a superadmin. */
class SystemSubcategoryController extends Controller
{
    public function __construct(private ManageSubcategoriesAction $subcategories) {}

    public function store(SaveCategoryNameRequest $request, int $category): RedirectResponse
    {
        $this->subcategories->create($request->user(), $category, $request->name(), $request->ip());
        Toast::success(__('Sub-category added.'));

        return back();
    }

    public function update(SaveCategoryNameRequest $request, int $subcategory): RedirectResponse
    {
        $this->subcategories->rename($request->user(), $subcategory, $request->name(), $request->ip());
        Toast::success(__('Sub-category name saved.'));

        return back();
    }

    public function archive(Request $request, int $subcategory): RedirectResponse
    {
        $this->subcategories->archive($request->user(), $subcategory, $request->ip());
        Toast::success(__('Sub-category archived.'));

        return back();
    }

    public function restore(Request $request, int $subcategory): RedirectResponse
    {
        $this->subcategories->restore($request->user(), $subcategory, $request->ip());
        Toast::success(__('Sub-category restored.'));

        return back();
    }
}
