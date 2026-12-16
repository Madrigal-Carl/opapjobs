<?php

use App\Models\Agency;
use App\Models\User;
use App\Notifications\VerifySignInNotification;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Password;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(fn () => Notification::fake());

function defaultPasswordStaff(array $attributes = []): User
{
    return User::factory()->agency()->forAgency(Agency::factory()->create())->create([
        'password' => 'opapjobs@123', 'must_change_password' => true, 'email_verified_at' => null, ...$attributes,
    ]);
}

/** The link in the latest sign-in email. */
function signInLink(User $staff): string
{
    return Notification::sent($staff, VerifySignInNotification::class)->last()->url;
}

/** Runs the callback as a different device: a separate session, signed out. */
function onAnotherDevice(Closure $callback): void
{
    $session = session()->all();
    $user = auth()->user();
    auth()->guard('web')->forgetUser();
    session()->flush();
    $callback();
    session()->flush();
    session()->put($session);

    if ($user !== null) {
        test()->actingAs($user);
    }
}

function choosePassword(string $password)
{
    return test()->put(route('default-password.update'), ['password' => $password, 'password_confirmation' => $password]);
}

test('opening the link on a phone moves the computer on to choosing a password', function () {
    $staff = defaultPasswordStaff();

    $this->post(route('login.store'), ['email' => $staff->email, 'password' => 'opapjobs@123'])->assertRedirect();
    $this->get(route('dashboard.overview'))->assertRedirect(route('default-password.verify'));
    $this->get(route('default-password.verify'))->assertOk()->assertInertia(fn (Assert $page) => $page
        ->component('auth/verify-sign-in')->where('email', $staff->email));
    $this->get(route('default-password.verify'))->assertOk();
    Notification::assertSentToTimes($staff, VerifySignInNotification::class, 1);
    choosePassword('my-own-password-1')->assertRedirect(route('default-password.verify'));

    $link = signInLink($staff);
    onAnotherDevice(function () use ($link): void {
        $this->get($link)->assertInertia(fn (Assert $page) => $page->component('auth/confirm-sign-in')->where('state', 'confirm'));
    });
    // Only looking at the link, as a mail scanner does, approves nothing.
    $this->get(route('default-password.verify'))->assertOk();

    onAnotherDevice(function () use ($link): void {
        $this->post($link)->assertRedirect($link);
        $this->get($link)->assertInertia(fn (Assert $page) => $page->where('state', 'approved'));
        $this->get(route('default-password.edit'))->assertRedirect(route('login'));
    });

    $this->get(route('default-password.verify'))->assertRedirect(route('default-password.edit'));
    $this->get(route('profile.edit'))->assertRedirect(route('default-password.edit'));
    choosePassword('opapjobs@123')->assertSessionHasErrors('password');

    DB::table('sessions')->insert(['id' => 'someone-else', 'user_id' => $staff->id, 'payload' => '', 'last_activity' => time()]);
    choosePassword('my-own-password-1')->assertSessionHasNoErrors()->assertRedirect(route('dashboard.overview'));

    $staff->refresh();
    expect($staff->must_change_password)->toBeFalse()
        ->and($staff->hasVerifiedEmail())->toBeTrue()
        ->and(Hash::check('my-own-password-1', $staff->password))->toBeTrue()
        ->and(DB::table('sessions')->where('id', 'someone-else')->exists())->toBeFalse();
    $this->get(route('dashboard.overview'))->assertOk();
    $this->get(route('default-password.edit'))->assertRedirect(route('dashboard.overview'));
});

test('opening the link in the same browser goes straight to choosing a password', function () {
    $staff = defaultPasswordStaff();

    $this->actingAs($staff)->get(route('default-password.verify'))->assertOk();
    $this->get(signInLink($staff))->assertRedirect(route('default-password.edit'));
    $this->get(route('default-password.edit'))->assertOk();
});

test('approving one sign-in does not let another session on the same account through', function () {
    $staff = defaultPasswordStaff();

    $this->actingAs($staff)->get(route('default-password.verify'));
    $ownersLink = signInLink($staff);

    onAnotherDevice(function () use ($staff, $ownersLink): void {
        $this->actingAs($staff)->get(route('default-password.verify'))->assertOk();
        $this->post($ownersLink);
        $this->get(route('default-password.verify'))->assertOk();
        choosePassword('not-the-owner-1')->assertRedirect(route('default-password.verify'));
    });

    expect(Hash::check('opapjobs@123', $staff->fresh()->password))->toBeTrue();
    $this->get(route('default-password.verify'))->assertRedirect(route('default-password.edit'));
});

test('a changed or expired link approves nothing', function () {
    $staff = defaultPasswordStaff();
    $this->actingAs($staff)->get(route('default-password.verify'));
    $link = signInLink($staff);

    onAnotherDevice(function () use ($link): void {
        $this->get($link.'x')->assertInertia(fn (Assert $page) => $page->where('state', 'expired')->where('email', null));
        $this->post($link.'x');
        $this->travel(61)->minutes();
        $this->get($link)->assertInertia(fn (Assert $page) => $page->where('state', 'expired'));
        $this->post($link);
        $this->travelBack();
    });

    $this->get(route('default-password.verify'))->assertOk();
});

test('the link can be sent again and the first one keeps working', function () {
    $staff = defaultPasswordStaff();
    $this->actingAs($staff)->get(route('default-password.verify'));
    $first = signInLink($staff);

    $this->post(route('default-password.send'))->assertRedirect()->assertSessionHas('status', 'sent');
    Notification::assertSentToTimes($staff, VerifySignInNotification::class, 2);
    $this->get($first)->assertRedirect(route('default-password.edit'));
});

test('two-factor cannot be set up while on the default password', function () {
    $staff = defaultPasswordStaff();

    $this->actingAs($staff)->withSession(['auth.password_confirmed_at' => time()])
        ->post(route('two-factor.enable'))->assertRedirect(route('default-password.verify'));

    expect($staff->fresh()->two_factor_secret)->toBeNull();
});

test('someone who already has their own password cannot use the change form to skip their current one', function () {
    $staff = defaultPasswordStaff(['must_change_password' => false, 'email_verified_at' => now()]);

    $this->actingAs($staff);
    choosePassword('my-own-password-1')->assertForbidden();
});

test('a forgot-password link also replaces the default password', function () {
    $staff = defaultPasswordStaff();

    $this->post(route('password.update'), [
        'token' => Password::broker()->createToken($staff), 'email' => $staff->email,
        'password' => 'my-own-password-1', 'password_confirmation' => 'my-own-password-1',
    ])->assertSessionHasNoErrors();

    expect($staff->fresh()->must_change_password)->toBeFalse()
        ->and($staff->fresh()->hasVerifiedEmail())->toBeTrue();
});
