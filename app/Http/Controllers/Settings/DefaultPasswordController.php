<?php

namespace App\Http\Controllers\Settings;

use App\Actions\Account\ReplaceDefaultPasswordAction;
use App\Http\Controllers\Controller;
use App\Http\Requests\Settings\ReplaceDefaultPasswordRequest;
use App\Services\Account\SignInVerificationService;
use App\Support\RoleHome;
use App\Support\Toast;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rules\Password;
use Inertia\Inertia;
use Inertia\Response;

class DefaultPasswordController extends Controller
{
    public function __construct(private SignInVerificationService $verification) {}

    /** Waits for the emailed link. The page polls this, and EnsurePasswordChanged moves it on once approved. */
    public function verify(Request $request): Response|RedirectResponse
    {
        $user = $request->user();

        if (! $user->must_change_password) {
            return redirect()->to(RoleHome::pathFor($user));
        }

        if (! $this->verification->hasSentLink($request->session())) {
            $this->verification->sendLink($user, $request->session(), $this->device($request));
        }

        return Inertia::render('auth/verify-sign-in', ['email' => $user->email, 'status' => $request->session()->get('status')]);
    }

    public function send(Request $request): RedirectResponse
    {
        if ($request->user()->must_change_password) {
            $this->verification->sendLink($request->user(), $request->session(), $this->device($request));
        }

        return back()->with('status', 'sent');
    }

    /** The emailed link, opened on any device and without signing in there. */
    public function confirm(Request $request, int $user, string $token): Response|RedirectResponse
    {
        $account = $request->hasValidSignature() ? $this->verification->awaiting($user) : null;

        if ($account !== null && $this->verification->isOwnLink($request->user(), $request->session(), $user, $token)) {
            $this->verification->approve($user, $token);

            return redirect()->route('default-password.edit');
        }

        return Inertia::render('auth/confirm-sign-in', [
            'state' => match (true) {
                $request->session()->get('status') === 'approved' => 'approved',
                $account === null => 'expired',
                default => 'confirm',
            },
            'email' => $account?->email,
            'device' => $request->string('device')->toString(),
            'signedInAt' => $request->integer('at'),
            'approveUrl' => $request->fullUrl(),
        ]);
    }

    /** A button rather than the link itself, so a mail scanner opening links approves nothing. */
    public function approve(Request $request, int $user, string $token): RedirectResponse
    {
        if (! $request->hasValidSignature() || $this->verification->awaiting($user) === null) {
            return back();
        }

        $this->verification->approve($user, $token);

        return redirect()->to($request->fullUrl())->with('status', 'approved');
    }

    public function edit(Request $request): Response|RedirectResponse
    {
        if (! $request->user()->must_change_password) {
            return redirect()->to(RoleHome::pathFor($request->user()));
        }

        return Inertia::render('auth/change-password', [
            'passwordRules' => Password::defaults()->toPasswordRulesString(),
        ]);
    }

    public function update(ReplaceDefaultPasswordRequest $request, ReplaceDefaultPasswordAction $action): RedirectResponse
    {
        $action->execute($request->user(), $request->validated('password'));
        $this->verification->finish($request->session());
        $request->session()->regenerate();
        Toast::success(__('Password saved. Welcome!'));

        return redirect()->to(RoleHome::pathFor($request->user()));
    }

    /** Enough for someone to recognise their own sign-in. */
    private function device(Request $request): string
    {
        $agent = (string) $request->userAgent();

        return match (true) {
            str_contains($agent, 'iPhone') => 'an iPhone',
            str_contains($agent, 'iPad') => 'an iPad',
            str_contains($agent, 'Android') => 'an Android device',
            str_contains($agent, 'Windows') => 'a Windows computer',
            str_contains($agent, 'Macintosh') => 'a Mac',
            default => 'another device',
        };
    }
}
