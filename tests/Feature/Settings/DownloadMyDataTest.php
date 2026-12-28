<?php

use App\Models\ApplicantDocument;
use App\Models\Application;
use App\Models\User;
use Illuminate\Support\Facades\Storage;
use Tests\Support\PublicCatalog;

test('people download their own data and files, and only their own', function () {
    Storage::fake('local');
    $user = User::factory()->applicant()->create(['name' => 'Maria Santos']);
    $other = User::factory()->applicant()->create(['name' => 'Pedro Cruz']);
    $post = PublicCatalog::post(PublicCatalog::agency(), ['job_title' => 'Welder']);
    foreach ([$user, $other] as $owner) {
        Application::factory()->for($post, 'jobPost')->for($owner, 'applicant')->create(['cover_letter' => "From {$owner->name}"]);
        Storage::disk('local')->put("applicants/{$owner->id}/cv.pdf", $owner->name);
        ApplicantDocument::query()->create([
            'applicant_user_id' => $owner->id, 'document_type' => 'resume', 'original_file_name' => '../cv.pdf',
            'storage_path' => "applicants/{$owner->id}/cv.pdf", 'mime_type' => 'application/pdf', 'file_size_bytes' => 2, 'uploaded_at' => now(),
        ]);
    }

    $response = $this->actingAs($user)->withSession(['auth.password_confirmed_at' => time()])
        ->get(route('profile.download'))->assertOk()->assertDownload('my-opap-data.zip');

    $zip = new ZipArchive;
    expect($zip->open($response->baseResponse->getFile()->getPathname()))->toBeTrue();
    $json = (string) $zip->getFromName('my-data.json');
    $names = array_map(fn (int $index) => $zip->getNameIndex($index), range(0, $zip->numFiles - 1));
    $zip->close();

    expect($json)->toContain('Maria Santos', 'From Maria Santos', 'Welder')->not->toContain('Pedro')
        ->and(array_filter($names, fn (string $name) => str_ends_with($name, 'cv.pdf')))->toHaveCount(1)
        ->and(implode($names))->not->toContain('../');
});

test('the download asks for the password first', function () {
    $this->actingAs(User::factory()->applicant()->create())->get(route('profile.download'))->assertRedirect(route('password.confirm'));
    $this->post(route('password.confirm.store'), ['password' => 'password'])->assertRedirect(route('profile.edit'));
    $this->get(route('profile.download'))->assertDownload('my-opap-data.zip');
});
