<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('connections', function (Blueprint $table) {
            $table->id();
            $table->foreignId('server_id')->constrained()->onDelete('cascade');

            $table->string('event_type'); // PLAYER_CONNECTED, PLAYER_DISCONNECTED
            $table->string('player_name');
            $table->uuid('player_uuid')->nullable();
            $table->integer('player_id')->nullable();
            $table->string('player_platform')->nullable();
            $table->string('player_faction')->nullable();
            $table->string('profile_name')->nullable();

            $table->timestamp('event_timestamp')->nullable();
            $table->timestamps();

            $table->index('player_uuid');
            $table->index('event_type');
            $table->index('event_timestamp');
            $table->index(['server_id', 'event_timestamp']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('connections');
    }
};
