<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('player_kills', function (Blueprint $table) {
            // Add missing columns if they don't exist
            if (!Schema::hasColumn('player_kills', 'killer_id')) {
                $table->integer('killer_id')->nullable()->after('killer_faction');
            }
            if (!Schema::hasColumn('player_kills', 'killer_platform')) {
                $table->string('killer_platform')->nullable()->after('killer_id');
            }
            if (!Schema::hasColumn('player_kills', 'killer_role')) {
                $table->string('killer_role')->nullable()->after('killer_platform');
            }
            if (!Schema::hasColumn('player_kills', 'killer_in_vehicle')) {
                $table->boolean('killer_in_vehicle')->default(false)->after('killer_position');
            }
            if (!Schema::hasColumn('player_kills', 'killer_vehicle')) {
                $table->string('killer_vehicle')->nullable()->after('killer_in_vehicle');
            }
            if (!Schema::hasColumn('player_kills', 'killer_vehicle_prefab')) {
                $table->string('killer_vehicle_prefab')->nullable()->after('killer_vehicle');
            }
            if (!Schema::hasColumn('player_kills', 'victim_id')) {
                $table->integer('victim_id')->nullable()->after('victim_faction');
            }
            if (!Schema::hasColumn('player_kills', 'victim_is_ai')) {
                $table->boolean('victim_is_ai')->default(false)->after('victim_id');
            }
            if (!Schema::hasColumn('player_kills', 'victim_role')) {
                $table->string('victim_role')->nullable()->after('victim_is_ai');
            }
            if (!Schema::hasColumn('player_kills', 'ai_type')) {
                $table->string('ai_type')->nullable()->after('victim_platform');
            }
        });
    }

    public function down(): void
    {
        Schema::table('player_kills', function (Blueprint $table) {
            $columns = ['killer_id', 'killer_platform', 'killer_role', 'killer_in_vehicle',
                       'killer_vehicle', 'killer_vehicle_prefab', 'victim_id', 'victim_is_ai',
                       'victim_role', 'ai_type'];
            foreach ($columns as $col) {
                if (Schema::hasColumn('player_kills', $col)) {
                    $table->dropColumn($col);
                }
            }
        });
    }
};
