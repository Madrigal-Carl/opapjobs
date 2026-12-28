<?php

use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\Support\PublicCatalog;

beforeEach(function () {
    $this->superadmin = User::factory()->superadmin()->create();
    $this->applicant = User::factory()->applicant()->create();
    $this->applicant->applicantProfile()->updateOrCreate([], ['is_visible_to_agencies' => false]);
});

test('superadmins find a hidden applicant, suspend them and bring them back', function () {
    $list = fn (string $status) => $this->get(route('dashboard.system.applicants', ['status' => $status]));

    $this->actingAs($this->superadmin);
    $list('hidden')->assertInertia(fn (Assert $page) => $page->has('applicants.data', 1)->where('filters.status', 'hidden'));

    $this->patch(route('dashboard.system.applicants.status', $this->applicant), ['status' => 'suspended'])->assertInertiaFlash('toast.type', 'success');
    expect($this->applicant->refresh()->suspended_at)->not->toBeNull();
    $list('suspended')->assertInertia(fn (Assert $page) => $page->where('applicants.data.0.id', $this->applicant->id));

    $this->patch(route('dashboard.system.applicants.status', $this->applicant), ['status' => 'active']);
    expect($this->applicant->refresh()->suspended_at)->toBeNull();
    $this->assertDatabaseHas('audit_logs', ['action' => 'account.reactivated', 'subject_id' => $this->applicant->id]);
});

test('agency staff cannot list hidden applicants or suspend anyone, and staff accounts are not applicants', function () {
    $staff = User::factory()->agency()->forAgency(PublicCatalog::agency())->create();

    $this->actingAs($staff)->get(route('dashboard.applicants', ['status' => 'hidden']))
        ->assertInertia(fn (Assert $page) => $page->has('applicants.data', 0)->where('filters.status', null));
    $this->patch(route('dashboard.system.applicants.status', $this->applicant), ['status' => 'suspended'])->assertForbidden();

    $this->actingAs($this->superadmin)->patch(route('dashboard.system.applicants.status', $staff), ['status' => 'suspended'])->assertNotFound();
});
