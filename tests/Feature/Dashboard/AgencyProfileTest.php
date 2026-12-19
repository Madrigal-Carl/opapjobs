<?php

use App\Models\Agency;
use App\Models\AuditLog;
use App\Models\User;
use App\Notifications\AgencyProfileChangedNotification;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;

beforeEach(function () {
    Storage::fake('local');
    Notification::fake();
    $this->superadmin = User::factory()->superadmin()->create();
    $this->agency = Agency::factory()->create(['agency_name' => 'Kalinaw Staffing', 'headquarters_city' => 'Makati City']);
    $this->admin = User::factory()->admin()->forAgency($this->agency)->create();
    $this->agency->update(['admin_user_id' => $this->admin->id]);
});

/** @return array<string, mixed> */
function agencyProfilePayload(array $overrides = []): array
{
    return [
        'headquarters_city' => 'Makati City', 'about' => null, 'year_established' => null, 'agency_size' => null,
        'public_email' => null, 'public_phone' => null, 'public_address' => null,
        'website_url' => null, 'facebook_url' => null, 'instagram_url' => null, 'x_url' => null,
        ...$overrides,
    ];
}

test('the agency admin sees their own agency with the OPAP-set fields', function () {
    $this->actingAs($this->admin)->get(route('dashboard.agency-profile'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page->component('dashboard/agency-profile')
            ->where('agency.agencyName', 'Kalinaw Staffing')
            ->where('agency.dmwLicenseNumber', $this->agency->dmw_license_number)
            ->where('seatsUsed', 1));
});

test('saving goes live at once, is logged and tells superadmins', function () {
    $this->actingAs($this->admin)->post(route('dashboard.agency-profile.update'), agencyProfilePayload([
        'about' => '  We place caregivers in Qatar.  ',
        'public_email' => 'careers@kalinaw.test',
    ]))->assertRedirect(route('dashboard.agency-profile'))->assertSessionHasNoErrors();

    expect($this->agency->fresh())
        ->about->toBe('We place caregivers in Qatar.')
        ->public_email->toBe('careers@kalinaw.test');

    expect(AuditLog::query()->where('actor_user_id', $this->admin->id)->where('action', 'agency.updated')->sole()->changes)
        ->toBe(['changed' => ['about', 'public_email']]);

    Notification::assertSentTo($this->superadmin, AgencyProfileChangedNotification::class,
        fn (AgencyProfileChangedNotification $notification) => $notification->toArray($this->superadmin)['body'] === 'Kalinaw Staffing changed: About, Public email.');
});

test('name, licence, pathway and seats cannot be changed here', function () {
    $this->actingAs($this->admin)->post(route('dashboard.agency-profile.update'), agencyProfilePayload([
        'agency_name' => 'Renamed', 'dmw_license_number' => '999-LB-0000', 'pathway' => 'seabased', 'agency_user_limit' => 99,
    ]))->assertSessionHasNoErrors();

    expect($this->agency->fresh())
        ->agency_name->toBe('Kalinaw Staffing')
        ->pathway->value->toBe('landbased')
        ->agency_user_limit->toBe(10);
    Notification::assertNothingSent();
});

test('a new logo replaces the old file, and remove clears it', function () {
    Storage::disk('local')->put('agencies/old/logo.png', 'old');
    $this->agency->update(['logo_path' => 'agencies/old/logo.png']);

    $this->actingAs($this->admin)->post(route('dashboard.agency-profile.update'), agencyProfilePayload([
        'logo' => UploadedFile::fake()->image('new.png'),
    ]))->assertSessionHasNoErrors();

    $path = $this->agency->fresh()->logo_path;
    Storage::disk('local')->assertExists($path);
    Storage::disk('local')->assertMissing('agencies/old/logo.png');

    $this->post(route('dashboard.agency-profile.update'), agencyProfilePayload(['remove_logo' => true]))->assertSessionHasNoErrors();

    expect($this->agency->fresh()->logo_path)->toBeNull();
    Storage::disk('local')->assertMissing($path);
});

test('about is capped at 2,000 characters and the city is required', function () {
    $this->actingAs($this->admin)->post(route('dashboard.agency-profile.update'), agencyProfilePayload([
        'headquarters_city' => '', 'about' => str_repeat('a', 2001),
    ]))->assertSessionHasErrors(['headquarters_city', 'about']);
});

test('agency staff cannot open or save the agency profile', function () {
    $staff = User::factory()->agency()->forAgency($this->agency)->create();

    $this->actingAs($staff)->get(route('dashboard.agency-profile'))->assertForbidden();
    $this->actingAs($staff)->post(route('dashboard.agency-profile.update'), agencyProfilePayload())->assertForbidden();
});
