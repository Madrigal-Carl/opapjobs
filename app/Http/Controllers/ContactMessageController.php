<?php

namespace App\Http\Controllers;

use App\Actions\Site\SubmitContactMessageAction;
use App\Enums\ContactSubject;
use App\Http\Requests\Site\SubmitContactMessageRequest;
use App\Support\Toast;
use Illuminate\Http\RedirectResponse;

/** A message sent from the public Contact page. */
class ContactMessageController extends Controller
{
    public function store(SubmitContactMessageRequest $request, SubmitContactMessageAction $action): RedirectResponse
    {
        $action->execute(
            $request->user(),
            $request->enum('subject', ContactSubject::class),
            $request->validated('name'),
            $request->validated('email'),
            $request->validated('message'),
            $request->validated('job_post_id') === null ? null : $request->integer('job_post_id'),
        );

        Toast::success(__('Message sent. We reply by email.'));

        return back();
    }
}
