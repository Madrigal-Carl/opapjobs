<?php

namespace App\Http\Controllers\Settings;

use App\Actions\Account\ReplaceDefaultPasswordAction;
use App\Http\Controllers\Controller;
use App\Http\Requests\Settings\ReplaceDefaultPasswordRequest;
use App\Support\RoleHome;
use App\Support\Toast;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rules\Password;
use Inertia\Inertia;
use Inertia\Response;

class DefaultPasswordController extends Controller
{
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
        $request->session()->regenerate();
        Toast::success(__('Password saved. Welcome!'));

        return redirect()->to(RoleHome::pathFor($request->user()));
    }
}
