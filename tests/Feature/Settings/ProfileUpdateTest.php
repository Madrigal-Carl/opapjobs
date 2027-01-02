<?php

use App\Models\Agency;
use App\Models\User;
use App\Notifications\QueuedVerifyEmail;
use Illuminate\Support\Facades\Notification;
use Inertia\Testing\AssertableInertia as Assert;

test('profile page is displayed', function () {
    $user = User::factory()->admin()->create();

    $response = $this
        ->actingAs($user)
        ->get(route('profile.edit'));

    $response->assertOk();
});

test('profile information can be updated', function () {
    Notification::fake();
    $user = User::factory()->admin()->create();

    $response = $this
        ->actingAs($user)
        ->patch(route('profile.update'), [
            'name' => 'Test User',
            'email' => 'test@example.com',
        ]);

    $response
        ->assertSessionHasNoErrors()
        ->assertRedirect(route('profile.edit'));

    $user->refresh();

    expect($user->name)->toBe('Test User');
    expect($user->email)->toBe('test@example.com');
    expect($user->email_verified_at)->toBeNull();
    Notification::assertSentToTimes($user, QueuedVerifyEmail::class, 1);
});

test('email verification status is unchanged when the email address is unchanged', function (string $email) {
    Notification::fake();
    $user = User::factory()->admin()->create(['email' => 'juan@example.com']);

    $response = $this
        ->actingAs($user)
        ->patch(route('profile.update'), [
            'name' => 'Test User',
            'email' => $email,
        ]);

    $response
        ->assertSessionHasNoErrors()
        ->assertRedirect(route('profile.edit'));

    expect($user->refresh()->email_verified_at)->not->toBeNull();
    Notification::assertNothingSent();
})->with(['same' => 'juan@example.com', 'different capitals' => 'Juan@Example.com']);

test('an email with capitals is saved in lowercase and still signs the user in', function () {
    $user = User::factory()->applicant()->create();

    $this
        ->actingAs($user)
        ->patch(route('profile.update'), ['name' => 'Juan', 'email' => 'Juan@Mail.com'])
        ->assertSessionHasNoErrors();

    expect($user->refresh()->email)->toBe('juan@mail.com');

    $this->post(route('logout'));
    $this->assertGuest();

    $this->post(route('login.store'), ['email' => 'Juan@Mail.com', 'password' => 'password']);
    $this->assertAuthenticatedAs($user);
});

test('a capitalised copy of another user\'s email is refused', function () {
    User::factory()->create(['email' => 'taken@example.com']);
    $user = User::factory()->admin()->create();

    $this
        ->actingAs($user)
        ->patch(route('profile.update'), ['name' => 'Test User', 'email' => 'Taken@Example.com'])
        ->assertSessionHasErrors('email');

    expect($user->fresh()->email)->toBe($user->email);
});

test('changing the email address requires verification on verified-only routes', function () {
    $user = User::factory()->admin()->create();

    $this
        ->actingAs($user)
        ->patch(route('profile.update'), [
            'name' => 'Test User',
            'email' => 'changed@example.com',
        ])
        ->assertRedirect(route('profile.edit'));

    expect($user->refresh()->email_verified_at)->toBeNull();

    $this->actingAs($user)
        ->get(route('profile.edit'))
        ->assertRedirect(route('verification.notice'));
});

test('user can delete their account', function () {
    $user = User::factory()->admin()->create();

    $response = $this
        ->actingAs($user)
        ->delete(route('profile.destroy'), [
            'password' => 'password',
        ]);

    $response
        ->assertSessionHasNoErrors()
        ->assertRedirect(route('home'));

    $this->assertGuest();
    $this->assertSoftDeleted($user);
});

test('correct password must be provided to delete account', function () {
    $user = User::factory()->admin()->create();

    $response = $this
        ->actingAs($user)
        ->from(route('profile.edit'))
        ->delete(route('profile.destroy'), [
            'password' => 'wrong-password',
        ]);

    $response
        ->assertSessionHasErrors('password')
        ->assertRedirect(route('profile.edit'));

    expect($user->fresh())->not->toBeNull();
});

test('an agency admin cannot delete their own account', function () {
    $user = User::factory()->admin()->forAgency(Agency::factory()->create())->create();
    $user->agency->forceFill(['admin_user_id' => $user->id])->save();
    $reason = 'You’re your agency’s admin. Ask OPAP support to choose another admin first.';

    $this->actingAs($user)->get(route('profile.edit'))
        ->assertInertia(fn (Assert $page) => $page->where('deleteBlockedReason', $reason));
    $this->delete(route('profile.destroy'), ['password' => 'password'])->assertSessionHasErrors(['password' => $reason]);

    $this->assertNotSoftDeleted($user);
    $this->assertAuthenticatedAs($user);
});

test('the only active superadmin cannot delete their account until there is another', function () {
    $user = User::factory()->superadmin()->create();
    $other = User::factory()->superadmin()->suspended()->create();

    $this->actingAs($user)->delete(route('profile.destroy'), ['password' => 'password'])->assertSessionHasErrors('password');
    $this->assertNotSoftDeleted($user);

    $other->forceFill(['suspended_at' => null])->save();
    $this->delete(route('profile.destroy'), ['password' => 'password'])->assertSessionHasNoErrors();
    $this->assertSoftDeleted($user);
});
