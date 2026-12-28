<?php

use App\Models\Agency;
use App\Models\User;
use App\Notifications\LicenceExpiryNotification;
use Illuminate\Support\Facades\Notification;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\Support\PublicCatalog;

beforeEach(function () {
    Notification::fake();
    $this->superadmin = User::factory()->superadmin()->create();
});

test('an expired licence stops showing as verified the day after its last day in the Philippines', function () {
    $this->travelTo(now('Asia/Manila')->setTime(7, 0)->utc());
    $agency = PublicCatalog::agency(attributes: ['licence_expires_on' => now('Asia/Manila')->toDateString()]);
    $verified = fn () => $this->get(route('agencies.index'))->assertInertia(fn (Assert $page) => $page
        ->where('agencies.items.0.verified', $agency->fresh()->isLicenceVerified()));

    $verified();
    expect($agency->isLicenceVerified())->toBeTrue()->and(Agency::query()->licenceVerified()->count())->toBe(1);

    $this->travel(1)->days();
    $verified();
    expect($agency->fresh()->isLicenceVerified())->toBeFalse()->and(Agency::query()->licenceNotVerified()->count())->toBe(1);
});

test('superadmins remove a verification, and cannot verify an expired licence', function () {
    $agency = PublicCatalog::agency();

    $this->actingAs($this->superadmin)->post(route('dashboard.system.agencies.unverify', $agency))->assertRedirect();
    expect($agency->refresh()->verified_at)->toBeNull();
    $this->assertDatabaseHas('audit_logs', ['action' => 'agency.unverified', 'subject_id' => $agency->id]);

    $agency->update(['licence_expires_on' => now()->subWeek()]);
    $this->post(route('dashboard.system.agencies.verify', $agency))->assertSessionHasErrors('licence_expires_on');
    expect($agency->refresh()->verified_at)->toBeNull();
});

test('superadmins are reminded 30 and 7 days before expiry and once it has expired', function () {
    foreach ([30, 29, 7, 0, -1, -2] as $days) {
        PublicCatalog::agency(attributes: ['licence_expires_on' => now('Asia/Manila')->addDays($days)->toDateString()]);
    }

    $this->artisan('opap:licence-expiry')->expectsOutput('3 licence expiry reminders sent.');

    Notification::assertSentToTimes($this->superadmin, LicenceExpiryNotification::class, 3);
});
