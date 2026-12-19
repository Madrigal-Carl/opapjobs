<?php

namespace App\Http\Controllers;

use App\Actions\Notification\ListNotificationsAction;
use App\Actions\Notification\MarkNotificationsReadAction;
use App\Http\Requests\Notification\NotificationIndexRequest;
use App\Http\Resources\NotificationResource;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** The bell's data, read by the panel with plain HTTP requests. */
class NotificationController extends Controller
{
    public function index(NotificationIndexRequest $request, ListNotificationsAction $list): JsonResponse
    {
        $page = $list->execute($request->user(), $request->unreadOnly(), $request->cursor());

        return response()->json([
            'data' => NotificationResource::collection($page->getCollection())->resolve($request),
            'next_cursor' => $page->nextCursor()?->encode(),
            'unread' => $list->unreadCount($request->user()),
        ]);
    }

    public function read(Request $request, string $notification, MarkNotificationsReadAction $mark): JsonResponse
    {
        $mark->execute($request->user(), $notification);

        return response()->json(['ok' => true]);
    }

    public function readAll(Request $request, MarkNotificationsReadAction $mark): JsonResponse
    {
        $mark->execute($request->user());

        return response()->json(['ok' => true]);
    }
}
