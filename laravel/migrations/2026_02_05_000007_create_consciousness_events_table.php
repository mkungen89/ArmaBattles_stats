<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('consciousness_events', function (Blueprint $table) {
            $table->id();
            $table->foreignId('server_id')->constrained()->onDelete('cascade');

            $table->string('event_type');
            $table->string('state')->nullable(); // UNCONSCIOUS, KNOCKED, CONSCIOUS

            $table->string('player_name');
            $table->uuid('player_uuid')->nullable();
            $table->integer('player_id')->nullable();
            $table->string('player_faction')->nullable();
            $table->json('position')->nullable();

            // Knocker info
            $table->string('knocker_name')->nullable();
            $table->uuid('knocker_uuid')->nullable();
            $table->integer('knocker_id')->nullable();
            $table->string('knocker_faction')->nullable();
            $table->boolean('is_friendly_knock')->default(false);
            $table->boolean('is_self_knock')->default(false);

            $table->timestamp('event_timestamp')->nullable();
            $table->timestamps();

            $table->index('player_uuid');
            $table->index('event_timestamp');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('consciousness_events');
    }
};
