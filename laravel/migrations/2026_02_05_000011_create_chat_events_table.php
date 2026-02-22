<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('chat_events', function (Blueprint $table) {
            $table->id();
            $table->foreignId('server_id')->constrained()->onDelete('cascade');

            $table->string('player_name');
            $table->uuid('player_uuid')->nullable();
            $table->integer('player_id')->nullable();

            $table->text('message');
            $table->string('channel')->nullable(); // GLOBAL, FACTION, SQUAD, etc.

            $table->timestamp('event_timestamp')->nullable();
            $table->timestamps();

            $table->index('player_uuid');
            $table->index('channel');
            $table->index('event_timestamp');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('chat_events');
    }
};
