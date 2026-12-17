<?php

use App\Models\User;
use App\Notifications\QueuedVerifyEmail;
use Illuminate\Support\Facades\Notification;
use Laravel\Fortify\Features;

beforeEach(function () {
    $this->skipUnlessFortifyHas(Features::registration());
});

test('registration screen can be rendered', function () {
    $response = $this->get(route('register'));

    $response->assertOk();
});

test('new users can register', function () {
    Notification::fake();

    $response = $this->post(route('register.store'), [
        'name' => 'Test User',
        'email' => 'test@example.com',
        'password' => 'password',
        'password_confirmation' => 'password',
    ]);

    $this->assertAuthenticated();
    $response->assertRedirect(route('verification.notice'));

    $user = User::where('email', 'test@example.com')->firstOrFail();

    expect($user->hasRole('applicant'))->toBeTrue();
    expect($user->email_verified_at)->toBeNull();

    Notification::assertSentTo($user, QueuedVerifyEmail::class);
});

test('sign-ups from one connection are limited each hour and failed ones do not count', function () {
    Notification::fake();
    $signUp = function (string $email) {
        auth()->logout();

        return $this->post(route('register.store'), [
            'name' => 'Test User', 'email' => $email, 'password' => 'password', 'password_confirmation' => 'password',
        ]);
    };

    $signUp('not-an-email')->assertSessionHasErrors('email');
    foreach (range(1, 20) as $number) {
        $signUp("applicant{$number}@example.com")->assertSessionHasNoErrors();
    }

    $signUp('applicant21@example.com')->assertSessionHasErrors(['email' => 'Too many accounts were created from this connection. Please try again in an hour.']);
    expect(User::where('email', 'applicant21@example.com')->exists())->toBeFalse();

    $this->travel(61)->minutes();
    $signUp('applicant21@example.com')->assertSessionHasNoErrors();
});
