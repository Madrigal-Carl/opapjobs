<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->timestamp('terms_accepted_at')->nullable();
            $table->string('terms_version', 20)->nullable();
        });
        Schema::table('agencies', function (Blueprint $table) {
            $table->date('licence_expires_on')->nullable()->index();
        });
        Schema::table('application_interviews', function (Blueprint $table) {
            $table->string('applicant_reply', 30)->nullable();
            $table->string('applicant_reply_note', 500)->nullable();
            $table->timestamp('applicant_replied_at')->nullable();
        });
        Schema::table('contact_messages', function (Blueprint $table) {
            // The job post a "Report this job" message is about.
            $table->foreignId('job_post_id')->nullable()->index()->constrained()->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('contact_messages', fn (Blueprint $table) => $table->dropConstrainedForeignId('job_post_id'));
        Schema::table('application_interviews', fn (Blueprint $table) => $table->dropColumn(['applicant_reply', 'applicant_reply_note', 'applicant_replied_at']));
        Schema::table('agencies', fn (Blueprint $table) => $table->dropColumn('licence_expires_on'));
        Schema::table('users', fn (Blueprint $table) => $table->dropColumn(['terms_accepted_at', 'terms_version']));
    }
};
