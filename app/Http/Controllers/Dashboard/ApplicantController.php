<?php

namespace App\Http\Controllers\Dashboard;

use App\Actions\Applicant\ChangeApplicantStatusAction;
use App\Actions\Applicant\ListApplicantsAction;
use App\Actions\Applicant\ResendVerificationEmailAction;
use App\Actions\Applicant\SetSavedApplicantAction;
use App\Actions\Applicant\ShowApplicantPhotoAction;
use App\Actions\Applicant\ShowApplicantProfileAction;
use App\Http\Controllers\Controller;
use App\Http\Requests\Dashboard\ApplicantIndexRequest;
use App\Http\Requests\Dashboard\ChangeApplicantStatusRequest;
use App\Http\Resources\ApplicantRowResource;
use App\Http\Resources\Site\ApplicantProfileResource;
use App\Support\ApplicantIndexFilters;
use App\Support\Toast;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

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
        // Invalid list values fall back to the defaults instead of failing the page.
        $filters = ApplicantIndexFilters::fromRequest($request);
        $shown = $action->execute($request->user(), $applicant, $filters, $request->ip());
        abort_if($shown === null, 404);

        return Inertia::render('dashboard/applicants/show', [
            'applicantId' => $applicant,
            'profile' => [
                // The default cover letter, files and visibility switch stay with the applicant.
                ...Arr::except(
                    (new ApplicantProfileResource($shown['profile']))->resolve($request),
                    ['coverLetter', 'documents', 'visibleToEmployers'],
                ),
                'avatarUrl' => $shown['profile']->applicantProfile?->avatar_path === null ? ''
                    : route('dashboard.applicants.photo', ['applicant' => $applicant, 'v' => $shown['profile']->applicantProfile->updated_at?->timestamp]),
            ],
            'neighbours' => $shown['neighbours'],
            'listQuery' => $filters->toQuery(),
            'isSaved' => $shown['saved'],
        ]);
    }

    public function status(ChangeApplicantStatusRequest $request, int $applicant, ChangeApplicantStatusAction $action): RedirectResponse
    {
        $status = (string) $request->validated('status');
        $action->execute($request->user(), $applicant, $status, $request->ip() ?? '0.0.0.0');
        Toast::success($status === 'suspended' ? __('Applicant suspended.') : __('Applicant can sign in again.'));

        return back();
    }

    public function resendVerification(Request $request, int $applicant, ResendVerificationEmailAction $action): RedirectResponse
    {
        $action->execute($request->user(), $applicant, $request->ip() ?? '0.0.0.0');
        Toast::success(__('Confirmation email sent.'));

        return back();
    }

    public function photo(int $applicant, ShowApplicantPhotoAction $action): StreamedResponse
    {
        $path = $action->execute($applicant);
        abort_if($path === null || ! Storage::disk('local')->exists($path), 404);

        return Storage::disk('local')->response($path, headers: ['Cache-Control' => 'private, max-age=86400']);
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
