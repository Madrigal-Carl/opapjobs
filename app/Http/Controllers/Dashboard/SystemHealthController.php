<?php

namespace App\Http\Controllers\Dashboard;

use App\Actions\Health\DeleteFailedJobAction;
use App\Actions\Health\RetryFailedJobAction;
use App\Actions\Health\ShowSystemHealthAction;
use App\Http\Controllers\Controller;
use App\Support\Toast;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/** Is the platform running, and what failed. */
class SystemHealthController extends Controller
{
    public function index(ShowSystemHealthAction $show): Response
    {
        return Inertia::render('dashboard/system/health', [
            'health' => Inertia::defer(fn (): array => $show->report()),
            'failedJobs' => Inertia::defer(function () use ($show): ?array {
                $jobs = $show->failedJobs();

                return $jobs === null ? null : [
                    'data' => $jobs->items(),
                    'meta' => [
                        'current_page' => $jobs->currentPage(), 'last_page' => $jobs->lastPage(),
                        'per_page' => $jobs->perPage(), 'total' => $jobs->total(),
                        'from' => $jobs->firstItem(), 'to' => $jobs->lastItem(),
                    ],
                ];
            }),
        ]);
    }

    public function retry(Request $request, string $uuid, RetryFailedJobAction $action): RedirectResponse
    {
        $action->execute($request->user(), $uuid, $request->ip());
        Toast::success(__('Job added back to the queue.'));

        return back();
    }

    public function destroy(Request $request, string $uuid, DeleteFailedJobAction $action): RedirectResponse
    {
        $action->execute($request->user(), $uuid, $request->ip());
        Toast::success(__('Failed job deleted.'));

        return back();
    }
}
