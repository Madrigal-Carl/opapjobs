<?php

use App\Enums\Role;
use App\Models\User;

test('the command creates a verified superadmin and refuses a bad password or a used email', function () {
    $run = fn (string $email, string $again) => $this->artisan('opap:create-superadmin', ['name' => 'Ana', 'email' => $email])
        ->expectsQuestion('Password', 'a-long-password')->expectsQuestion('Password again', $again);

    $run('ana@example.com', 'different')->assertExitCode(1);
    $run('ana@example.com', 'a-long-password')->assertExitCode(0);
    $run('ana@example.com', 'a-long-password')->assertExitCode(1);

    $user = User::query()->where('email', 'ana@example.com')->sole();
    expect($user->email_verified_at)->not->toBeNull()->and($user->getRoleNames()->all())->toBe([Role::Superadmin->value]);
});
