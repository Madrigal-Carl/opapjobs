<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /** Applicants opt in to the Monday "Jobs for you" email; off by default. */
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->boolean('jobs_for_you_email')->default(false)->after('remember_token');
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn('jobs_for_you_email');
        });
    }
};
