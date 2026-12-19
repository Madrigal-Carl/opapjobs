<?php

namespace App\Http\Controllers\Dashboard;

use App\Actions\Contact\ChangeContactMessageStatusAction;
use App\Actions\Contact\ListContactMessagesAction;
use App\Http\Controllers\Controller;
use App\Http\Requests\Dashboard\ChangeContactMessageStatusRequest;
use App\Http\Requests\Dashboard\SystemContactMessageIndexRequest;
use App\Http\Resources\SystemContactMessageRowResource;
use App\Support\Toast;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use Inertia\Response;

/** The superadmin's inbox of messages sent from the public Contact Us page. */
class SystemContactMessageController extends Controller
{
    public function index(SystemContactMessageIndexRequest $request, ListContactMessagesAction $list): Response
    {
        $filters = $request->filters();
        $messages = $list->execute($filters);

        return Inertia::render('dashboard/system/contact-messages', [
            'messages' => [
                'data' => SystemContactMessageRowResource::collection($messages->getCollection())->resolve($request),
                'meta' => [
                    'current_page' => $messages->currentPage(), 'last_page' => $messages->lastPage(),
                    'per_page' => $messages->perPage(), 'total' => $messages->total(),
                    'from' => $messages->firstItem(), 'to' => $messages->lastItem(),
                ],
            ],
            'filters' => $filters->toArray(),
            'kpis' => Inertia::defer(fn (): array => $list->kpis()),
        ]);
    }

    public function status(ChangeContactMessageStatusRequest $request, int $message, ChangeContactMessageStatusAction $action): RedirectResponse
    {
        $change = (string) $request->validated('action');
        $action->execute($request->user(), $message, $change);

        match ($change) {
            'resolve' => Toast::success(__('Message marked resolved.')),
            'reopen' => Toast::success(__('Message reopened.')),
            default => null,
        };

        return back();
    }
}
