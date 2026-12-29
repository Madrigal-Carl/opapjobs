<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // A failed sign-in has no known person behind it, only the account that was tried.
        Schema::table('audit_logs', function (Blueprint $table) {
            $table->unsignedBigInteger('actor_user_id')->nullable()->change();
        });

        Schema::create('contact_message_replies', function (Blueprint $table) {
            $table->id();
            $table->foreignId('contact_message_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->text('body');
            $table->timestamps();
            $table->index('contact_message_id');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('contact_message_replies');

        DB::table('audit_logs')->whereNull('actor_user_id')->delete();
        Schema::table('audit_logs', function (Blueprint $table) {
            $table->unsignedBigInteger('actor_user_id')->nullable(false)->change();
        });
    }
};
