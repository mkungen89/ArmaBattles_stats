<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('gm_sessions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('server_id')->constrained()->onDelete('cascade');

            $table->string('event_type'); // GM_ENTER, GM_EXIT
            $table->string('player_name');
            $table->uuid('player_uuid')->nullable();
            $table->integer('player_id')->nullable();
            $table->integer('duration')->nullable(); // seconds in GM mode

            $table->timestamp('event_timestamp')->nullable();
            $table->timestamps();

            $table->index('player_uuid');
            $table->index('event_type');
            $table->index('event_timestamp');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('gm_sessions');
    }
};
