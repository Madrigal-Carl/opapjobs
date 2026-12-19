<?php

use App\Models\User;
use Database\Seeders\DemoNotificationSeeder;

test('the demo seeder fills each demo bell once, with three unread', function () {
    app()->detectEnvironment(fn () => 'local');
    $applicant = User::factory()->applicant()->create(['email' => 'applicant@example.test']);

    $this->seed(DemoNotificationSeeder::class);
    $this->seed(DemoNotificationSeeder::class);

    expect($applicant->notifications()->count())->toBe(count(DemoNotificationSeeder::notifications()['applicant@example.test']))
        ->and($applicant->unreadNotifications()->count())->toBe(3);
});
