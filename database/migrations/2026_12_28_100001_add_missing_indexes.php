<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /** Columns read on every profile, application and overview page that had no index. */
    public function up(): void
    {
        Schema::table('application_stage_history', function (Blueprint $table) {
            $table->index(['application_id', 'created_at']);
            $table->index(['changed_by_user_id', 'created_at']);
        });
        Schema::table('audit_logs', function (Blueprint $table) {
            $table->index('created_at');
            $table->index('actor_user_id');
            $table->index(['subject_type', 'subject_id']);
        });

        foreach (['applicant_documents', 'applicant_experiences', 'applicant_education', 'applicant_certifications'] as $name) {
            Schema::table($name, fn (Blueprint $table) => $table->index('applicant_user_id'));
        }

        // Public search compares LOWER(job_title); the existing index only covers the raw column.
        DB::statement('CREATE INDEX job_posts_lower_job_title_trgm_index ON job_posts USING GIN (LOWER(job_title) gin_trgm_ops)');
    }

    public function down(): void
    {
        DB::statement('DROP INDEX job_posts_lower_job_title_trgm_index');

        foreach (['applicant_documents', 'applicant_experiences', 'applicant_education', 'applicant_certifications'] as $name) {
            Schema::table($name, fn (Blueprint $table) => $table->dropIndex(['applicant_user_id']));
        }

        Schema::table('audit_logs', function (Blueprint $table) {
            $table->dropIndex(['created_at']);
            $table->dropIndex(['actor_user_id']);
            $table->dropIndex(['subject_type', 'subject_id']);
        });
        Schema::table('application_stage_history', function (Blueprint $table) {
            $table->dropIndex(['application_id', 'created_at']);
            $table->dropIndex(['changed_by_user_id', 'created_at']);
        });
    }
};
