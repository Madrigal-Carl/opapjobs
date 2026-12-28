<?php

use App\Models\Employer;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\Support\PublicCatalog;

beforeEach(function () {
    $this->agency = PublicCatalog::agency();
    $this->staff = User::factory()->agency()->forAgency($this->agency)->create();
    $this->employer = Employer::factory()->for($this->agency)->create(['employer_name' => 'Acme']);
    $this->input = ['employer_name' => 'Acme Gulf', 'employer_location' => 'Doha', 'employer_license_number' => 'L-9'];
});

test('staff list, edit and archive their own agency’s employers', function () {
    Employer::factory()->create();

    $this->actingAs($this->staff)->get(route('dashboard.employers'))
        ->assertInertia(fn (Assert $page) => $page->has('employers', 1)->where('employers.0.name', 'Acme'));
    $this->put(route('dashboard.employers.update', $this->employer), $this->input)->assertInertiaFlash('toast.message', 'Employer updated.');
    expect($this->employer->refresh()->employer_name)->toBe('Acme Gulf');

    $this->patch(route('dashboard.employers.archive', $this->employer))->assertInertiaFlash('toast.message', 'Employer archived.');
    $this->assertSoftDeleted($this->employer);
});

test('another agency’s employer cannot be changed, and names stay unique', function () {
    $other = Employer::factory()->create();
    Employer::factory()->for($this->agency)->create(['employer_name' => 'ACME gulf']);

    $this->actingAs($this->staff)->put(route('dashboard.employers.update', $other), $this->input)->assertNotFound();
    $this->patch(route('dashboard.employers.archive', $other))->assertNotFound();
    $this->put(route('dashboard.employers.update', $this->employer), $this->input)->assertSessionHasErrors('employer_name');
});

test('new job posts cannot pick an archived employer, and existing ones still show it', function () {
    $post = PublicCatalog::post($this->agency, ['employer_id' => $this->employer->id]);
    $this->employer->delete();

    $this->actingAs($this->staff)->get(route('dashboard.jobs.create'))->assertInertia(fn (Assert $page) => $page->has('employers', 0));
    expect($post->fresh()->employer->employer_name)->toBe('Acme');
});
