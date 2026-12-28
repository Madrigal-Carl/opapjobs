<?php

namespace App\Http\Controllers\Dashboard;

use App\Actions\Employer\ManageEmployersAction;
use App\Actions\Employer\StoreEmployerAction;
use App\Http\Controllers\Controller;
use App\Http\Requests\Dashboard\StoreEmployerRequest;
use App\Http\Resources\EmployerRowResource;
use App\Support\Toast;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class EmployerController extends Controller
{
    public function index(Request $request, ManageEmployersAction $action): Response
    {
        return Inertia::render('dashboard/employers', [
            'employers' => EmployerRowResource::collection($action->list($request->user()))->resolve($request),
        ]);
    }

    public function update(StoreEmployerRequest $request, int $employer, ManageEmployersAction $action): RedirectResponse
    {
        $action->update($request->user(), $employer, $request->toDto());
        Toast::success(__('Employer updated.'));

        return back();
    }

    public function archive(Request $request, int $employer, ManageEmployersAction $action): RedirectResponse
    {
        $action->archive($request->user(), $employer);
        Toast::success(__('Employer archived.'));

        return back();
    }

    public function store(StoreEmployerRequest $request, StoreEmployerAction $action): RedirectResponse
    {
        $employer = $action->execute($request->user(), $request->toDto());
        Toast::success(__('Employer added.'));
        Inertia::flash('createdEmployer', [
            'id' => $employer->id, 'name' => $employer->employer_name,
            'location' => $employer->employer_location, 'license_number' => $employer->employer_license_number,
        ]);

        return back();
    }
}
