<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('base_events', function (Blueprint $table) {
            $table->id();
            $table->foreignId('server_id')->constrained()->onDelete('cascade');

            $table->string('event_type'); // BASE_CAPTURED, BASE_SEIZED
            $table->string('base_name');
            $table->json('position')->nullable();

            // Individual player (BASE_SEIZED)
            $table->string('player_name')->nullable();
            $table->uuid('player_uuid')->nullable();
            $table->integer('player_id')->nullable();
            $table->string('player_faction')->nullable();
            $table->integer('xp_awarded')->nullable();

            // Team event (BASE_CAPTURE)
            $table->string('capturing_faction')->nullable();
            $table->string('previous_faction')->nullable();
            $table->integer('player_count')->nullable();
            $table->json('player_ids')->nullable();
            $table->json('player_names')->nullable();

            $table->timestamp('event_timestamp')->nullable();
            $table->timestamps();

            $table->index('base_name');
            $table->index('event_type');
            $table->index('event_timestamp');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('base_events');
    }
};
