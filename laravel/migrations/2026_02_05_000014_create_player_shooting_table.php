<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('player_shooting', function (Blueprint $table) {
            $table->id();
            $table->foreignId('server_id')->constrained()->onDelete('cascade');

            $table->string('player_name');
            $table->uuid('player_uuid')->nullable();
            $table->integer('player_id')->nullable();
            $table->string('player_platform')->nullable();
            $table->string('player_faction')->nullable();

            $table->json('weapons')->nullable(); // {"M16A2": 30, "AK-74": 60}
            $table->integer('total_rounds')->default(0);

            $table->timestamp('event_timestamp')->nullable();
            $table->timestamps();

            $table->index('player_uuid');
            $table->index('event_timestamp');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('player_shooting');
    }
};
