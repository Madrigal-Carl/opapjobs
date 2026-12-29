<?php

namespace App\Repositories\Account;

use App\Models\ApplicantDocument;
use App\Models\Application;
use App\Models\ApplicationAnswer;
use App\Models\ApplicationInterview;
use App\Models\ContactMessage;
use App\Models\ContactMessageReply;
use App\Models\SavedApplicant;
use App\Models\User;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;

/** Everything stored about one person: read for Download my data, erased with their account. */
class PersonalDataRepository
{
    /** @return Collection<int, Application> */
    public function applications(User $user): Collection
    {
        return $user->applications()->with(['jobPost.agency', 'answers.question', 'interviews'])->orderBy('id')->get();
    }

    /** @return Collection<int, ContactMessage> */
    public function messages(User $user): Collection
    {
        return ContactMessage::query()->with('replies')->where('user_id', $user->id)->orderBy('id')->get();
    }

    /**
     * Removed files too: their rows stay while an old application points at them.
     *
     * @return Collection<int, ApplicantDocument>
     */
    public function documents(User $user): Collection
    {
        return ApplicantDocument::withTrashed()->where('applicant_user_id', $user->id)->orderBy('id')->get();
    }

    /** Deletes the rows and blanks personal text in the ones agencies and OPAP keep. */
    public function erase(User $user, string $placeholderEmail): void
    {
        $applicationIds = Application::query()->where('applicant_user_id', $user->id)->pluck('id');
        Application::query()->whereKey($applicationIds)->update(['resume_document_id' => null, 'cover_letter' => null]);
        ApplicationAnswer::query()->whereIn('application_id', $applicationIds)->delete();
        ApplicationInterview::query()->whereIn('application_id', $applicationIds)->update(['applicant_reply_note' => null]);
        DB::table('application_documents')->whereIn('application_id', $applicationIds)->delete();

        foreach (['experiences', 'education', 'certifications', 'skills', 'savedByStaff', 'notifications', 'applicantProfile', 'staffProfile'] as $relation) {
            $user->{$relation}()->delete();
        }
        $user->savedJobPosts()->detach();
        SavedApplicant::query()->where('staff_user_id', $user->id)->delete();
        ApplicantDocument::withTrashed()->where('applicant_user_id', $user->id)->forceDelete();
        $messages = ContactMessage::query()->where(fn ($query) => $query->where('user_id', $user->id)
            // Sent while signed out. Only a confirmed address proves those are theirs.
            ->when($user->email_verified_at !== null, fn ($query) => $query->orWhereRaw('LOWER(email) = ?', [mb_strtolower($user->email)])));
        // Replies often greet the person by name.
        ContactMessageReply::query()->whereIn('contact_message_id', (clone $messages)->select('id'))->delete();
        $messages->update(['name' => null, 'email' => $placeholderEmail, 'user_id' => null]);
    }
}
