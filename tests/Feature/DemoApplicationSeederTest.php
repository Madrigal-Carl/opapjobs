<?php

use App\Enums\ApplicationStage;
use App\Models\ApplicantDocument;
use Database\Seeders\DemoAgencySeeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

test('the demo seeder fills every stage for every agency without exceeding hired slots', function () {
    app()->detectEnvironment(fn () => 'local');
    Storage::fake('local');

    $this->seed();

    // A seeded applicant can apply with their seeded resume only if its file exists.
    expect(ApplicantDocument::query()->pluck('storage_path')->reject(fn (string $path): bool => Storage::disk('local')->exists($path))->all())->toBe([]);

    $stages = collect(ApplicationStage::cases())->map(fn (ApplicationStage $stage): string => $stage->value)->sort()->values()->all();
    $pairs = DB::table('applications')
        ->join('job_posts', 'job_posts.id', '=', 'applications.job_post_id')
        ->join('agencies', 'agencies.id', '=', 'job_posts.agency_id')
        // DemoPublicCatalogSeeder adds its own agencies with hires; this test covers the dashboard demo agencies.
        ->whereIn('agencies.slug', DemoAgencySeeder::SLUGS)
        ->select('agencies.slug', 'applications.stage')->distinct()->get();

    expect($pairs->pluck('slug')->unique()->sort()->values()->all())->toBe(collect(DemoAgencySeeder::SLUGS)->sort()->values()->all());

    foreach (DemoAgencySeeder::SLUGS as $slug) {
        expect($pairs->where('slug', $slug)->pluck('stage')->sort()->values()->all())->toBe($stages);
    }

    expect(DB::table('applications')
        ->join('job_posts', 'job_posts.id', '=', 'applications.job_post_id')
        ->where('applications.stage', ApplicationStage::Endorsed->value)
        ->select('applications.job_post_id')
        ->groupBy('applications.job_post_id', 'job_posts.vacant_positions')
        ->havingRaw('count(*) > job_posts.vacant_positions')
        ->get())->toBeEmpty();
});

test('seeded applicants have their time worked counted, though seeding fires no model events', function () {
    app()->detectEnvironment(fn () => 'local');
    Storage::fake('local');

    $this->seed();

    $withRoles = DB::table('applicant_experiences')->distinct()->pluck('applicant_user_id');
    $counted = DB::table('applicant_profiles')->whereIn('user_id', $withRoles)
        ->where(fn ($query) => $query->where('experience_months', '>', 0)->orWhereNotNull('experience_open_from'))
        ->count();

    expect($withRoles)->not->toBeEmpty()->and($counted)->toBe($withRoles->count());
});
