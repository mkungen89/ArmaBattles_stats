<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('players', function (Blueprint $table) {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->string('name');
            $table->string('platform')->nullable(); // PLATFORM_PC, PLATFORM_XBL, PLATFORM_PSN
            $table->string('profile_name')->nullable();

            // Aggregated stats (updated periodically)
            $table->integer('total_kills')->default(0);
            $table->integer('total_deaths')->default(0);
            $table->integer('total_ai_kills')->default(0);
            $table->integer('total_team_kills')->default(0);
            $table->integer('total_roadkills')->default(0);
            $table->integer('total_xp')->default(0);
            $table->integer('total_playtime_seconds')->default(0);
            $table->decimal('total_walking_distance', 12, 2)->default(0);
            $table->decimal('total_vehicle_distance', 12, 2)->default(0);
            $table->integer('total_rounds_fired')->default(0);
            $table->integer('total_grenades_thrown')->default(0);
            $table->integer('total_heals')->default(0);
            $table->integer('total_base_captures')->default(0);

            $table->timestamp('first_seen_at')->nullable();
            $table->timestamp('last_seen_at')->nullable();
            $table->timestamps();

            $table->index('name');
            $table->index('platform');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('players');
    }
};
