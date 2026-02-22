<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('server_status', function (Blueprint $table) {
            $table->id();
            $table->foreignId('server_id')->constrained()->onDelete('cascade');

            $table->string('server_name')->nullable();
            $table->string('map')->nullable();
            $table->integer('players')->default(0);
            $table->integer('max_players')->default(64);
            $table->integer('ping')->nullable();

            $table->timestamp('event_timestamp')->nullable();
            $table->timestamps();

            $table->index(['server_id', 'event_timestamp']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('server_status');
    }
};
