<?php

use App\Enums\JobPostStatus;
use App\Models\Employer;
use App\Models\User;
use Tests\Support\PublicCatalog;

/** @return array<string, mixed>|null */
function jobPostingData(string $html): ?array
{
    return preg_match('#<script type="application/ld\+json">(.*?)</script>#s', $html, $match) === 1 ? json_decode($match[1], true, flags: JSON_THROW_ON_ERROR) : null;
}

test('a job page carries its title and Google job data in the HTML', function () {
    $post = PublicCatalog::post(PublicCatalog::agency(), [
        'job_title' => 'Welder </script><b>', 'closing_date' => now()->addMonth()->toDateString(), 'recruitment_type' => 'joborder',
        'job_description' => "## Duties\n- Weld **pipes**",
    ]);

    $html = $this->get(route('jobs.show', $post))->assertOk()->assertSee('Riyadh, Saudi Arabia | OPAP Jobs Abroad</title>', false)->getContent();

    expect(jobPostingData($html))->toMatchArray([
        '@type' => 'JobPosting', 'title' => 'Welder </script><b>',
        'description' => "<h2>Duties</h2>\n<ul>\n<li>Weld <strong>pipes</strong></li>\n</ul>\n",
        'jobLocation' => ['@type' => 'Place', 'address' => ['@type' => 'PostalAddress', 'addressLocality' => 'Riyadh', 'addressCountry' => 'Saudi Arabia']],
    ]);
});

test('the job data never names a manpooling employer', function () {
    $agency = PublicCatalog::agency();
    $post = PublicCatalog::post($agency, [
        'recruitment_type' => 'manpooling', 'job_order_number' => null,
        'employer_id' => Employer::factory()->for($agency)->create(['employer_name' => 'Secret Shipyard'])->id,
    ]);

    $this->get(route('jobs.show', $post))->assertOk()->assertDontSee('Secret Shipyard');
});

test('the sitemap lists open jobs only, and robots points to it', function () {
    $open = PublicCatalog::post(PublicCatalog::agency());
    $closed = PublicCatalog::post(PublicCatalog::agency(), ['status' => JobPostStatus::Closed]);

    $this->get('/sitemap.xml')->assertOk()->assertHeader('Content-Type', 'application/xml')
        ->assertSee(route('jobs.show', $open).'<', false)->assertDontSee(route('jobs.show', $closed).'<', false)->assertSee(route('privacy'), false);
    $this->get('/robots.txt')->assertOk()->assertSee('Sitemap: '.route('sitemap'));
});

test('missing pages show the friendly page, and Inertia visits reload into it', function () {
    $this->get('/no-such-page')->assertNotFound()->assertSee('We can’t find that page')->assertSee('Go to the home page');
    $this->get('/guides/no-such-guide')->assertNotFound();
    $this->get('/no-such-page', ['X-Inertia' => 'true'])->assertStatus(409)->assertHeader('X-Inertia-Location', url('/no-such-page'));
    // A failed background part must not reload the page, which would ask for it again.
    $this->get('/no-such-page', ['X-Inertia' => 'true', 'X-Inertia-Partial-Component' => 'home'])->assertNotFound();
});

test('a refused action in the app sends people back with a message', function () {
    $applicant = User::factory()->applicant()->create();

    $this->actingAs($applicant)->from(route('applications'))
        ->patch(route('interviews.reply', 999999), ['reply' => 'confirmed'], ['X-Inertia' => 'true'])
        ->assertRedirect(route('applications'))->assertInertiaFlash('toast.type', 'error')->assertSessionHasErrors('error');
});
