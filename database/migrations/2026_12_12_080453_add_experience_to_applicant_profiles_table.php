<?php

use App\Models\ApplicantProfile;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Time worked, kept on the profile so the Applicants page can sort by it.
     * See App\Support\ExperienceSpan.
     */
    public function up(): void
    {
        Schema::table('applicant_profiles', function (Blueprint $table) {
            $table->unsignedInteger('experience_months')->default(0);
            $table->unsignedInteger('experience_open_from')->nullable();
        });

        ApplicantProfile::query()->select('user_id')->orderBy('user_id')
            ->chunk(500, fn ($profiles) => $profiles->each(fn (ApplicantProfile $profile) => ApplicantProfile::syncExperience($profile->user_id)));
    }

    public function down(): void
    {
        Schema::table('applicant_profiles', function (Blueprint $table) {
            $table->dropColumn(['experience_months', 'experience_open_from']);
        });
    }
};
