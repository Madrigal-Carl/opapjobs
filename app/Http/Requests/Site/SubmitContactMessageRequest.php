<?php

namespace App\Http\Requests\Site;

use App\Enums\ContactSubject;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class SubmitContactMessageRequest extends FormRequest
{
    /** @return array<string, list<mixed>> */
    public function rules(): array
    {
        $isGuest = $this->user() === null;

        return [
            'subject' => ['required', Rule::enum(ContactSubject::class)],
            // A signed-in sender's account supplies these, so their input is ignored.
            'name' => $isGuest ? ['nullable', 'string', 'max:255'] : ['exclude'],
            'email' => $isGuest ? ['required', 'string', 'email', 'max:255'] : ['exclude'],
            'message' => ['required', 'string', 'max:5000'],
            // Sent by "Report this job" on a job's page.
            'job_post_id' => ['exclude_unless:subject,'.ContactSubject::Listing->value, 'nullable', 'integer', 'exists:job_posts,id'],
        ];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return [
            'subject' => __('Choose what this is about.'),
            'email.required' => __('Add your email so we can reply.'),
            'email.email' => __('Enter a valid email address.'),
            'message.required' => __('Add a message first.'),
            'message.max' => __('Keep your message to 5,000 characters or fewer.'),
        ];
    }
}
