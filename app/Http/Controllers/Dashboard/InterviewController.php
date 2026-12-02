<?php

namespace App\Http\Controllers\Dashboard;

use App\Actions\Application\ListInterviewsAction;
use App\Actions\Application\UpdateInterviewStatusAction;
use App\Enums\Permission;
use App\Exceptions\Application\IllegalApplicationTransitionException;
use App\Http\Controllers\Controller;
use App\Http\Requests\Dashboard\InterviewIndexRequest;
use App\Http\Requests\Dashboard\UpdateInterviewStatusRequest;
use App\Http\Resources\InterviewRowResource;
use App\Support\Toast;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use Inertia\Response;

class InterviewController extends Controller
{
    public function __construct(private ListInterviewsAction $list) {}

    public function index(InterviewIndexRequest $request): Response
    {
        $filters = $request->filters();
        $user = $request->user();

        return Inertia::render('dashboard/schedule', [
            'interviews' => function () use ($user, $filters, $request): array {
                $results = $this->list->execute($user, $filters)['interviews'];
                assert($results !== null);

                return [
                    'data' => InterviewRowResource::collection($results->getCollection())->resolve($request),
                    'meta' => [
                        'current_page' => $results->currentPage(), 'last_page' => $results->lastPage(),
                        'per_page' => $results->perPage(), 'total' => $results->total(),
                        'from' => $results->firstItem(), 'to' => $results->lastItem(),
                    ],
                ];
            },
            'filters' => $filters->toArray(),
            'kpis' => Inertia::defer(fn (): ?array => $this->list->execute($user, $filters, includeInterviews: false, includeKpis: true)['kpis']),
            'canManageApplications' => $user->can(Permission::ManageApplications->value),
        ]);
    }

    public function status(UpdateInterviewStatusRequest $request, int $interview, UpdateInterviewStatusAction $action): RedirectResponse|JsonResponse
    {
        try {
            $updated = $action->execute($request->user(), $interview, $request->status(), $request->reason(), $request->ip() ?? '0.0.0.0');
        } catch (IllegalApplicationTransitionException $exception) {
            if ($request->expectsJson()) {
                return response()->json(['message' => $exception->getMessage()], 422);
            }

            Toast::error($exception->getMessage());

            return back();
        }

        Toast::success(__('Interview marked :status.', ['status' => $updated->status->label()]));

        return back();
    }
}
