<?php

use App\Models\Application;
use App\Models\User;
use Tests\Support\PublicCatalog;

test('staff export only their own agency’s applications, filtered, with formulas made harmless', function () {
    $post = PublicCatalog::post(PublicCatalog::agency(), ['job_title' => 'Welder']);
    $apply = fn (string $name, $to, string $stage) => Application::factory()->for($to, 'jobPost')
        ->for(User::factory()->applicant()->create(['name' => $name]), 'applicant')->create(['stage' => $stage]);
    $apply('=HYPERLINK("http://evil")', $post, 'shortlisted');
    $apply('Pending Person', $post, 'pending');
    $apply('Other Agency', PublicCatalog::post(PublicCatalog::agency()), 'shortlisted');

    $csv = $this->actingAs($post->poster)->get(route('dashboard.applications.export', ['stage' => 'shortlisted']))
        ->assertOk()->assertDownload()->streamedContent();

    expect($csv)->toContain("\"'=HYPERLINK(", 'Welder', 'Shortlisted')->not->toContain('Pending Person')->not->toContain('Other Agency')
        ->and(substr_count(trim($csv), "\n"))->toBe(1);
    $this->assertDatabaseHas('audit_logs', ['action' => 'applications.exported', 'actor_user_id' => $post->poster->id]);
});
