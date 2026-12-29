<?php

namespace App\Services\Account;

use App\Models\ApplicantDocument;
use App\Models\Application;
use App\Models\ApplicationInterview;
use App\Models\ContactMessage;
use App\Models\User;
use App\Repositories\Account\PersonalDataRepository;
use App\Repositories\Site\ApplicantRepository;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use RuntimeException;
use Throwable;
use ZipArchive;

/** Everything the site holds about one person, for Download my data. */
class PersonalDataService
{
    public function __construct(private ApplicantRepository $applicants, private PersonalDataRepository $personalData) {}

    /** Writes the ZIP to a temporary file and returns its path; the caller deletes it. */
    public function zip(User $user): string
    {
        $path = tempnam(sys_get_temp_dir(), 'opap');
        $zip = new ZipArchive;

        if ($path === false || $zip->open($path, ZipArchive::OVERWRITE) !== true) {
            throw new RuntimeException('Could not create the data file.');
        }

        try {
            $zip->addFromString('my-data.json', json_encode($this->data($user), JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR));

            foreach ($this->files($user) as $name => $storagePath) {
                if (Storage::disk('local')->exists($storagePath)) {
                    $zip->addFile(Storage::disk('local')->path($storagePath), $name);
                }
            }

            if (! $zip->close()) {
                throw new RuntimeException('Could not finish the data file.');
            }
        } catch (Throwable $exception) {
            @unlink($path);

            throw $exception;
        }

        return $path;
    }

    /** @return array<string, mixed> */
    private function data(User $user): array
    {
        return [
            'account' => [
                'name' => $user->name, 'email' => $user->email, 'joined' => $user->created_at?->toIso8601String(),
                'last_sign_in' => $user->last_login_at?->toIso8601String(),
                'terms_accepted' => $user->terms_accepted_at?->toIso8601String(), 'terms_version' => $user->terms_version,
                'jobs_for_you_email' => $user->jobs_for_you_email,
                'phone' => $user->staffProfile?->phone,
            ],
            'profile' => $this->applicants->profile($user->id)?->makeHidden(['id', 'documents'])->toArray(),
            'applications' => $this->personalData->applications($user)->map(fn (Application $application): array => [
                'job' => $application->jobPost->job_title, 'agency' => $application->jobPost->agency->agency_name,
                'stage' => $application->stage->label(), 'applied' => $application->submitted_at->toIso8601String(),
                'cover_letter' => $application->cover_letter,
                'answers' => $application->answers->map(fn ($answer): array => ['question' => $answer->question?->question_text, 'answer' => $answer->answer_text])->all(),
                'interviews' => $application->interviews->map(fn (ApplicationInterview $interview): array => [
                    'time' => $interview->localStart()->toIso8601String(), 'status' => $interview->status->label(),
                    'your_answer' => $interview->applicant_reply?->value, 'your_note' => $interview->applicant_reply_note,
                ])->all(),
            ])->all(),
            'saved_jobs' => $user->savedJobPosts()->pluck('job_title')->all(),
            'agency_reviews' => $user->reviewsWritten()->with('agency')->get()->map(fn ($review): array => [
                'agency' => $review->agency?->agency_name, 'rating' => $review->rating, 'review' => $review->review_text,
            ])->all(),
            'messages_to_opap' => $this->personalData->messages($user)->map(fn (ContactMessage $message): array => ['sent' => $message->created_at?->toIso8601String(), 'message' => $message->message, 'replies' => $message->replies->pluck('body')->all()])->all(),
        ];
    }

    /** @return array<string, string> Name in the ZIP => storage path. Files kept for past applications are included. */
    private function files(User $user): array
    {
        $files = $this->personalData->documents($user)->mapWithKeys(fn (ApplicantDocument $document): array => [
            // The id keeps two files with one name apart; the name is the person's own text, so it can't pick a folder.
            "files/{$document->id}-".Str::replace(['/', '\\'], '-', $document->original_file_name) => $document->storage_path,
        ])->all();

        $photo = $user->applicantProfile?->avatar_path;

        return $photo === null ? $files : [...$files, 'files/photo.'.pathinfo($photo, PATHINFO_EXTENSION) => $photo];
    }
}
