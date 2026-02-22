<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('player_distance', function (Blueprint $table) {
            $table->id();
            $table->foreignId('server_id')->constrained()->onDelete('cascade');

            $table->string('player_name');
            $table->uuid('player_uuid')->nullable();
            $table->integer('player_id')->nullable();
            $table->string('player_platform')->nullable();
            $table->string('player_faction')->nullable();

            $table->decimal('walking_distance', 12, 2)->default(0);
            $table->integer('walking_time_seconds')->default(0);
            $table->decimal('total_vehicle_distance', 12, 2)->default(0);
            $table->integer('total_vehicle_time_seconds')->default(0);
            $table->json('vehicles')->nullable(); // {"UAZ-469": {"distance": 500, "time": 60}}
            $table->boolean('is_final_log')->default(false);

            $table->timestamp('event_timestamp')->nullable();
            $table->timestamps();

            $table->index('player_uuid');
            $table->index('event_timestamp');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('player_distance');
    }
};
