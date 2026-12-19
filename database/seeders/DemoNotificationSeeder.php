<?php

namespace Database\Seeders;

use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class DemoNotificationSeeder extends Seeder
{
    /**
     * Fills the bell for the main demo accounts: a mix of read and unread, enough
     * for "See more" to load a second page. Safe to run again.
     */
    public function run(): void
    {
        if (! app()->environment('local')) {
            return;
        }

        DB::transaction(function (): void {
            $now = CarbonImmutable::now();

            foreach (self::notifications() as $email => $rows) {
                $user = User::query()->where('email', $email)->first();

                if ($user === null) {
                    continue;
                }

                $user->notifications()->where('type', self::class)->delete();

                foreach ($rows as $index => [$icon, $tone, $title, $body, $url, $hoursAgo]) {
                    $user->notifications()->create([
                        'id' => (string) Str::uuid(),
                        'type' => self::class,
                        'data' => compact('icon', 'tone', 'title', 'body', 'url'),
                        // The newest three stay unread.
                        'read_at' => $index < 3 ? null : $now->subHours($hoursAgo),
                        'created_at' => $now->subHours($hoursAgo),
                        'updated_at' => $now->subHours($hoursAgo),
                    ]);
                }
            }
        });
    }

    /** @return array<string, list<array{0: string, 1: string, 2: string, 3: string, 4: string, 5: int}>> */
    public static function notifications(): array
    {
        return [
            'applicant@example.test' => [
                ['calendar', 'amber', 'Interview tomorrow', 'Caregiver at 10:00 AM with Kalinaw Overseas Staffing.', route('applications'), 1],
                ['check', 'green', 'Application moved forward', 'Your application for Electrician is now Shortlisted.', route('applications'), 5],
                ['calendar', 'blue', 'Interview rescheduled', 'Your interview for Welder moved to Friday, 2:00 PM.', route('applications'), 20],
                ['check', 'green', 'Application sent', 'Kalinaw Overseas Staffing has your application for Caregiver.', route('applications'), 48],
                ['star', 'navy', 'Your review was edited', 'Reason: removed a phone number.', route('agencies.index'), 72],
                ['userX', 'navy', 'Application closed', 'Cook in Dubai is no longer hiring.', route('jobs.index'), 120],
                ['check', 'green', 'Application sent', 'Northwind Manpower has your application for Cook.', route('applications'), 160],
            ],
            'admin@example.test' => [
                ['userPlus', 'teal', 'New application', 'Maria Santos applied for Caregiver.', route('dashboard.applications'), 1],
                ['calendar', 'amber', 'Interview tomorrow', 'Juan Dela Cruz for Electrician at 9:00 AM.', route('dashboard.schedule'), 3],
                ['clock', 'amber', 'Job post closes in 3 days', 'Welder closes on Dec 22. Extend it if you still need people.', route('dashboard.jobs'), 8],
                ['userX', 'navy', 'Application withdrawn', 'Ana Reyes withdrew from Cook.', route('dashboard.applications'), 26],
                ['userPlus', 'teal', 'New application', 'Paolo Garcia applied for Welder.', route('dashboard.applications'), 50],
                ['userPlus', 'teal', 'New application', 'Liza Mendoza applied for Caregiver.', route('dashboard.applications'), 96],
            ],
            'superadmin@example.test' => [
                ['shield', 'red', 'New listing report', 'Rosa Cruz: This listing asks for a placement fee before the interview.', route('dashboard.system.contact-messages'), 2],
                ['building', 'teal', 'Agency profile updated', 'Kalinaw Overseas Staffing changed: About, Public phone.', route('dashboard.system.agencies'), 6],
                ['shield', 'amber', '2 licences to check', 'Applicants see a warning on these agencies until you verify them.', route('dashboard.system.agencies'), 30],
                ['inbox', 'navy', 'New Contact Us message', 'Mariel Santos: I cannot upload my resume.', route('dashboard.system.contact-messages'), 54],
                ['inbox', 'navy', 'New Contact Us message', 'ben@example.test: How do I change my email address?', route('dashboard.system.contact-messages'), 100],
                ['building', 'teal', 'Agency profile updated', 'Northwind Manpower changed: Logo.', route('dashboard.system.agencies'), 140],
            ],
        ];
    }
}
