<?php

use App\Events\StaffAccountCreated;
use App\Listeners\SendStaffPasswordResetLink;
use App\Models\Agency;
use App\Models\User;
use Illuminate\Auth\Notifications\VerifyEmail;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Facades\URL;

function defaultPasswordStaff(array $attributes = []): User
{
    return User::factory()->agency()->forAgency(Agency::factory()->create())->create([
        'password' => 'opapjobs@123', 'must_change_password' => true, 'email_verified_at' => null, ...$attributes,
    ]);
}

test('a new staff member signs in, verifies their email, then chooses a password before the dashboard opens', function () {
    $staff = defaultPasswordStaff();
    $choose = fn (string $password) => $this->put(route('default-password.update'), ['password' => $password, 'password_confirmation' => $password]);

    $this->post(route('login.store'), ['email' => $staff->email, 'password' => 'opapjobs@123'])->assertRedirect(route('verification.notice'));
    $this->get(route('dashboard.overview'))->assertRedirect(route('verification.notice'));
    $this->get(route('default-password.edit'))->assertRedirect(route('verification.notice'));
    $choose('my-own-password-1')->assertRedirect(route('verification.notice'));

    $this->get(URL::temporarySignedRoute('verification.verify', now()->addHour(), ['id' => $staff->id, 'hash' => sha1($staff->email)]));
    expect($staff->fresh()->hasVerifiedEmail())->toBeTrue();

    $this->get(route('dashboard.overview'))->assertRedirect(route('default-password.edit'));
    $this->get(route('profile.edit'))->assertRedirect(route('default-password.edit'));
    $choose('opapjobs@123')->assertSessionHasErrors('password');

    DB::table('sessions')->insert(['id' => 'someone-else', 'user_id' => $staff->id, 'payload' => '', 'last_activity' => time()]);
    $choose('my-own-password-1')->assertSessionHasNoErrors()->assertRedirect(route('dashboard.overview'));

    expect($staff->fresh()->must_change_password)->toBeFalse()
        ->and(Hash::check('my-own-password-1', $staff->fresh()->password))->toBeTrue()
        ->and(DB::table('sessions')->where('id', 'someone-else')->exists())->toBeFalse();
    $this->get(route('dashboard.overview'))->assertOk();
    $this->get(route('default-password.edit'))->assertRedirect(route('dashboard.overview'));
});

test('two-factor cannot be set up while on the default password', function () {
    $staff = defaultPasswordStaff();

    $this->actingAs($staff)->withSession(['auth.password_confirmed_at' => time()])
        ->post(route('two-factor.enable'))->assertRedirect(route('verification.notice'));

    expect($staff->fresh()->two_factor_secret)->toBeNull();
});

test('someone who already has their own password cannot use the change form to skip their current one', function () {
    $staff = defaultPasswordStaff(['must_change_password' => false, 'email_verified_at' => now()]);

    $this->actingAs($staff)->put(route('default-password.update'), ['password' => 'my-own-password-1', 'password_confirmation' => 'my-own-password-1'])
        ->assertForbidden();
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

test('a new staff account on the default password is emailed a verification link', function () {
    Notification::fake();
    $staff = defaultPasswordStaff();

    (new SendStaffPasswordResetLink)->handle(new StaffAccountCreated($staff));

    Notification::assertSentTo($staff, VerifyEmail::class);
    Notification::assertCount(1);
});
