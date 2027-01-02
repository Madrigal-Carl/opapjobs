<?php

namespace App\Http\Controllers\Settings;

use App\Actions\Account\EraseOwnAccountAction;
use App\Http\Controllers\Controller;
use App\Http\Requests\Settings\ProfileDeleteRequest;
use App\Http\Requests\Settings\ProfileUpdateRequest;
use App\Services\Account\AccountService;
use App\Services\Account\PersonalDataService;
use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class ProfileController extends Controller
{
    /**
     * Show the user's profile settings page.
     */
    public function edit(Request $request, AccountService $accounts): Response
    {
        return Inertia::render('settings/profile', [
            'mustVerifyEmail' => $request->user() instanceof MustVerifyEmail,
            'status' => $request->session()->get('status'),
            'deleteBlockedReason' => $accounts->ownDeletionBlockedReason($request->user()),
        ]);
    }

    /**
     * Update the user's profile information.
     */
    public function update(ProfileUpdateRequest $request): RedirectResponse
    {
        $request->user()->fill($request->validated());

        if ($request->user()->isDirty('email')) {
            $request->user()->email_verified_at = null;
        }

        $request->user()->save();

        if ($request->user()->wasChanged('email')) {
            $request->user()->sendEmailVerificationNotification();
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Profile updated.')]);

        return to_route('profile.edit');
    }

    /** Everything the site holds about the signed-in person, as one ZIP file. */
    public function download(Request $request, PersonalDataService $data): BinaryFileResponse
    {
        return response()->download($data->zip($request->user()), 'my-opap-data.zip', ['Content-Type' => 'application/zip'])->deleteFileAfterSend();
    }

    /**
     * Delete the user's profile.
     */
    public function destroy(ProfileDeleteRequest $request, AccountService $accounts, EraseOwnAccountAction $erase): RedirectResponse
    {
        $user = $request->user();
        $blockedReason = $accounts->ownDeletionBlockedReason($user);

        if ($blockedReason !== null) {
            throw ValidationException::withMessages(['password' => $blockedReason]);
        }

        $erase->execute($user, $request->ip() ?? '0.0.0.0');

        Auth::logout();

        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return redirect('/');
    }
}
