<?php

namespace App\Http\Controllers\Dashboard;

use App\Actions\Applicant\ListApplicantsAction;
use App\Actions\Applicant\SetSavedApplicantAction;
use App\Actions\Applicant\ShowApplicantProfileAction;
use App\Http\Controllers\Controller;
use App\Http\Requests\Dashboard\ApplicantIndexRequest;
use App\Http\Resources\ApplicantRowResource;
use App\Http\Resources\Site\ApplicantProfileResource;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Arr;
use Inertia\Inertia;
use Inertia\Response;

class ApplicantController extends Controller
{
    public function __construct(private ListApplicantsAction $list) {}

    public function index(ApplicantIndexRequest $request): Response
    {
        $filters = $request->filters();
        $applicants = $this->list->execute($request->user(), $filters)['applicants'];
        assert($applicants instanceof LengthAwarePaginator);

        return Inertia::render('dashboard/applicants', [
            'applicants' => [
                'data' => ApplicantRowResource::collection($applicants->getCollection())->resolve($request),
                'meta' => [
                    'current_page' => $applicants->currentPage(), 'last_page' => $applicants->lastPage(),
                    'per_page' => $applicants->perPage(), 'total' => $applicants->total(),
                    'from' => $applicants->firstItem(), 'to' => $applicants->lastItem(),
                ],
            ],
            'filters' => $filters->toArray(),
            'kpis' => Inertia::defer(fn (): ?array => $this->list->execute($request->user(), $filters, includeRows: false, includeKpis: true)['kpis']),
        ]);
    }

    public function show(Request $request, int $applicant, ShowApplicantProfileAction $action): Response
    {
        $shown = $action->execute($request->user(), $applicant);
        abort_if($shown === null, 404);

        return Inertia::render('dashboard/applicants/show', [
            'applicantId' => $applicant,
            'profile' => [
                // The default cover letter, files and visibility switch stay with the applicant.
                ...Arr::except(
                    (new ApplicantProfileResource($shown['profile']))->resolve($request),
                    ['coverLetter', 'documents', 'visibleToEmployers'],
                ),
                // shortcut: the photo route serves only the signed-in applicant's own photo, so staff see initials; add a staff photo route to show it.
                'avatarUrl' => '',
            ],
            'neighbours' => $shown['neighbours'],
            'isSaved' => $shown['saved'],
        ]);
    }

    public function save(Request $request, int $applicant, SetSavedApplicantAction $action): RedirectResponse
    {
        $action->execute($request->user(), $applicant, saved: true);

        return back();
    }

    public function unsave(Request $request, int $applicant, SetSavedApplicantAction $action): RedirectResponse
    {
        $action->execute($request->user(), $applicant, saved: false);

        return back();
    }
}
