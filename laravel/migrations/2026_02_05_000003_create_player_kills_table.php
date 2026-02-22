<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('player_kills', function (Blueprint $table) {
            $table->id();
            $table->foreignId('server_id')->constrained()->onDelete('cascade');

            // Killer info
            $table->string('killer_name')->nullable();
            $table->uuid('killer_uuid')->nullable();
            $table->string('killer_faction')->nullable();
            $table->integer('killer_id')->nullable();
            $table->string('killer_platform')->nullable();
            $table->string('killer_role')->nullable();
            $table->json('killer_position')->nullable();

            // Vehicle info
            $table->boolean('killer_in_vehicle')->default(false);
            $table->string('killer_vehicle')->nullable();
            $table->string('killer_vehicle_prefab')->nullable();

            // Victim info
            $table->string('victim_name')->nullable();
            $table->uuid('victim_uuid')->nullable();
            $table->string('victim_faction')->nullable();
            $table->integer('victim_id')->nullable();
            $table->boolean('victim_is_ai')->default(false);
            $table->string('victim_role')->nullable();
            $table->json('victim_position')->nullable();
            $table->string('victim_platform')->nullable();
            $table->string('ai_type')->nullable();

            // Weapon info
            $table->string('weapon_name')->nullable();
            $table->string('weapon_type')->nullable();
            $table->string('damage_type')->nullable();

            // Kill details
            $table->decimal('kill_distance', 10, 2)->nullable();
            $table->boolean('is_team_kill')->default(false);
            $table->boolean('is_roadkill')->default(false);
            $table->string('event_type')->nullable();

            $table->timestamp('event_timestamp')->nullable();
            $table->timestamps();

            $table->index('killer_uuid');
            $table->index('victim_uuid');
            $table->index('weapon_name');
            $table->index('event_timestamp');
            $table->index(['server_id', 'event_timestamp']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('player_kills');
    }
};
