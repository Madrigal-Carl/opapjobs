<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * The agency/admin "Candidates" screen is now "Applicants"; keep existing role grants.
     */
    public function up(): void
    {
        DB::table('permissions')->where('name', 'view candidates')->update(['name' => 'view applicants']);
        app()['cache']->forget(config('permission.cache.key'));
    }

    public function down(): void
    {
        DB::table('permissions')->where('name', 'view applicants')->update(['name' => 'view candidates']);
        app()['cache']->forget(config('permission.cache.key'));
    }
};
