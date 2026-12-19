<?php

use App\Enums\ContactMessageStatus;
use App\Models\ContactMessage;
use App\Models\User;
use Database\Seeders\DemoContactMessageSeeder;

test('the demo seeder fills the Contact Us inbox once, in every status', function () {
    app()->detectEnvironment(fn () => 'local');
    $superadmin = User::factory()->superadmin()->create();
    $applicant = User::factory()->applicant()->create(['email' => 'patricia.balagtas@example.test']);

    $this->seed(DemoContactMessageSeeder::class);
    $this->seed(DemoContactMessageSeeder::class);

    $byStatus = ContactMessage::query()->get()->countBy(fn (ContactMessage $message): string => $message->status->value);

    expect(ContactMessage::count())->toBe(count(DemoContactMessageSeeder::messages()))
        ->and($byStatus->all())->toBe(['new' => 3, 'open' => 3, 'resolved' => 6])
        ->and(ContactMessage::query()->where('user_id', $applicant->id)->count())->toBe(1)
        ->and(ContactMessage::query()->where('status', ContactMessageStatus::Resolved)
            ->where('resolved_by_user_id', $superadmin->id)->whereNotNull('resolved_at')->count())->toBe(6);
});
