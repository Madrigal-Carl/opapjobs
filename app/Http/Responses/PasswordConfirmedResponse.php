<?php

namespace App\Http\Responses;

use App\Support\RoleHome;
use App\Support\Toast;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Laravel\Fortify\Contracts\PasswordConfirmedResponse as PasswordConfirmedResponseContract;
use Symfony\Component\HttpFoundation\Response;

class PasswordConfirmedResponse implements PasswordConfirmedResponseContract
{
    /**
     * Create an HTTP response that represents the object.
     *
     * @param  Request  $request
     * @return Response
     */
    public function toResponse($request)
    {
        // The password form can't receive a file, so the person starts the download again themselves.
        if ($request->session()->get('url.intended') === route('profile.download')) {
            $request->session()->forget('url.intended');
            Toast::success(__('Password confirmed. You can download your data now.'));

            return redirect()->route('profile.edit');
        }

        return $request->wantsJson()
            ? new JsonResponse('', 201)
            : redirect()->intended(RoleHome::pathFor($request->user()));
    }
}
