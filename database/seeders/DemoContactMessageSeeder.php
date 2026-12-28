<?php

namespace Database\Seeders;

use App\Enums\ContactMessageStatus;
use App\Enums\ContactSubject;
use App\Models\ContactMessage;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class DemoContactMessageSeeder extends Seeder
{
    /**
     * Fills the superadmin's Contact Us inbox with messages in every status,
     * from guests and from demo applicants. Safe to run again.
     */
    public function run(): void
    {
        if (! app()->environment('local')) {
            return;
        }

        DB::transaction(function (): void {
            $now = CarbonImmutable::now(config('app.local_timezone'));
            $superadminId = User::role('superadmin')->value('id');
            $applicants = User::query()
                ->whereIn('email', array_column(DemoApplicantSeeder::applicants(), 'email'))
                ->pluck('id', 'email');

            foreach (self::messages() as [$sender, $subject, $status, $daysAgo, $message]) {
                $sentAt = $now->subDays($daysAgo)->setTime(8 + $daysAgo % 9, ($daysAgo * 7) % 60);
                $userId = $applicants[$sender['email']] ?? null;
                $resolved = $status === ContactMessageStatus::Resolved;

                ContactMessage::query()->updateOrCreate(['email' => $sender['email'], 'message' => $message], [
                    'user_id' => $userId,
                    'name' => $sender['name'],
                    'subject' => $subject,
                    'status' => $status,
                    'resolved_at' => $resolved ? $sentAt->addDay() : null,
                    'resolved_by_user_id' => $resolved ? $superadminId : null,
                    'created_at' => $sentAt,
                    'updated_at' => $resolved ? $sentAt->addDay() : $sentAt,
                ]);
            }
        });
    }

    /**
     * Sender, topic, status, days ago and text of each demo message. Senders
     * whose email belongs to a demo applicant are linked to that account.
     *
     * @return list<array{0: array{name: ?string, email: string}, 1: ContactSubject, 2: ContactMessageStatus, 3: int, 4: string}>
     */
    public static function messages(): array
    {
        $applicant = fn (int $index): array => [
            'name' => DemoApplicantSeeder::applicants()[$index]['name'],
            'email' => DemoApplicantSeeder::applicants()[$index]['email'],
        ];
        $guest = fn (?string $name, string $email): array => ['name' => $name, 'email' => $email];

        return [
            [$guest('Lorna Bautista', 'lorna.bautista@example.test'), ContactSubject::Listing, ContactMessageStatus::New, 0,
                "A caregiver post for Taiwan asks me to pay a ₱45,000 processing fee before the interview. Is this allowed? The recruiter sent the request through Messenger, not the agency's office."],
            [$applicant(3), ContactSubject::Application, ContactMessageStatus::New, 1,
                'I applied to the staff nurse opening two weeks ago and it still says Submitted. Can you check if the agency received my documents?'],
            [$guest(null, 'jmercado.ofw@example.test'), ContactSubject::SiteIssue, ContactMessageStatus::New, 2,
                'The upload button for my passport copy does nothing on my phone. I am using an older Android phone.'],
            [$applicant(8), ContactSubject::Account, ContactMessageStatus::Open, 3,
                'I changed my number and can no longer get the sign-in code. How do I turn off two-step sign-in?'],
            [$guest('Ernesto Villareal', 'ernesto.villareal@example.test'), ContactSubject::Listing, ContactMessageStatus::Open, 5,
                'This welder job says the agency is licensed, but I cannot find their license number on the DMW website. Please check before people apply.'],
            [$guest('Grace Navarro', 'grace.navarro@example.test'), ContactSubject::Other, ContactMessageStatus::Open, 6,
                'Do you have job posts for Japan under the specified skilled worker program? I could not find a filter for it.'],
            [$applicant(14), ContactSubject::Application, ContactMessageStatus::Resolved, 9,
                'I sent my application to the wrong job post by mistake. Can it be withdrawn?'],
            [$guest('Alma Reyes', 'alma.reyes@example.test'), ContactSubject::Account, ContactMessageStatus::Resolved, 12,
                'I did not get the email to confirm my account. I already checked my spam folder.'],
            [$applicant(27), ContactSubject::Listing, ContactMessageStatus::Resolved, 16,
                'The interview address in this listing is a private house, not an office. It felt unsafe, so I did not go.'],
            [$guest('Teodoro Castillo', 'teodoro.castillo@example.test'), ContactSubject::SiteIssue, ContactMessageStatus::Resolved, 21,
                'The job list was showing posts that had already closed. It seems fine today.'],
            [$guest(null, 'seaman.inquiry@example.test'), ContactSubject::Other, ContactMessageStatus::Resolved, 34,
                'How long does it usually take for an agency to reply after I apply for a seafarer position?'],
            [$applicant(5), ContactSubject::Account, ContactMessageStatus::Resolved, 45,
                'Please delete my account. I already found work abroad. Thank you for the help.'],
        ];
    }
}
