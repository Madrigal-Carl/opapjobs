<?php

namespace App\Http\Controllers\Dashboard;

use App\Actions\Review\ChangeSystemReviewStatusAction;
use App\Actions\Review\ListSystemReviewsAction;
use App\Actions\Review\UpdateSystemReviewAction;
use App\Http\Controllers\Controller;
use App\Http\Requests\Dashboard\ChangeSystemReviewStatusRequest;
use App\Http\Requests\Dashboard\SystemReviewIndexRequest;
use App\Http\Requests\Dashboard\UpdateSystemReviewRequest;
use App\Http\Resources\SystemReviewRowResource;
use App\Support\Toast;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use Inertia\Response;

class SystemReviewController extends Controller
{
    public function index(SystemReviewIndexRequest $request, ListSystemReviewsAction $list): Response
    {
        $filters = $request->filters();
        $reviews = $list->execute($filters);

        return Inertia::render('dashboard/system/reviews', [
            'reviews' => [
                'data' => SystemReviewRowResource::collection($reviews->getCollection())->resolve($request),
                'meta' => [
                    'current_page' => $reviews->currentPage(), 'last_page' => $reviews->lastPage(),
                    'per_page' => $reviews->perPage(), 'total' => $reviews->total(),
                    'from' => $reviews->firstItem(), 'to' => $reviews->lastItem(),
                ],
            ],
            'filters' => $filters->toArray(),
            'agencies' => $list->agencyOptions(),
            'kpis' => Inertia::defer(fn (): array => $list->kpis()),
        ]);
    }

    public function update(UpdateSystemReviewRequest $request, int $review, UpdateSystemReviewAction $action): RedirectResponse
    {
        $action->execute(
            $request->user(), $review, (int) $request->validated('rating'), $request->reviewText(),
            (string) $request->validated('reason'), $request->boolean('notify'), $request->ip() ?? '0.0.0.0',
        );
        Toast::success(__('Review updated.'));

        return back();
    }

    public function status(ChangeSystemReviewStatusRequest $request, int $review, ChangeSystemReviewStatusAction $action): RedirectResponse
    {
        $change = (string) $request->validated('action');
        $reason = $request->validated('reason');
        $action->execute($request->user(), $review, $change, is_string($reason) ? trim($reason) : null, $request->ip() ?? '0.0.0.0');
        Toast::success(match ($change) {
            'hide' => __('Review hidden.'), 'unhide' => __('Review unhidden.'),
            'archive' => __('Review archived.'), default => __('Review restored.'),
        });

        return back();
    }
}
