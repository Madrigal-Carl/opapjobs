<?php

use App\Models\ContactMessage;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\Support\PublicCatalog;

test('a report from a job page reaches the superadmin inbox with the job attached', function () {
    $post = PublicCatalog::post(PublicCatalog::agency(), ['job_title' => 'Welder']);

    $this->post(route('contact.store'), [
        'subject' => 'listing', 'email' => 'guest@example.com', 'message' => 'It asks for money', 'job_post_id' => $post->id,
    ])->assertSessionHasNoErrors();

    $this->actingAs(User::factory()->superadmin()->create())->get(route('dashboard.system.contact-messages'))
        ->assertInertia(fn (Assert $page) => $page->where('messages.data.0.job', ['id' => $post->id, 'title' => 'Welder']));
});

test('a report about a job that does not exist is refused, and other subjects ignore the job', function () {
    $post = PublicCatalog::post(PublicCatalog::agency());
    $message = ['email' => 'guest@example.com', 'message' => 'Hello'];

    $this->post(route('contact.store'), [...$message, 'subject' => 'listing', 'job_post_id' => 999999])->assertSessionHasErrors('job_post_id');
    $this->post(route('contact.store'), [...$message, 'subject' => 'account', 'job_post_id' => $post->id])->assertSessionHasNoErrors();

    expect(ContactMessage::sole()->job_post_id)->toBeNull();
});
