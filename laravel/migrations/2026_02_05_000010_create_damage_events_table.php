<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('damage_events', function (Blueprint $table) {
            $table->id();
            $table->foreignId('server_id')->constrained()->onDelete('cascade');

            $table->string('damage_type')->nullable();
            $table->decimal('damage_amount', 10, 2)->nullable();
            $table->string('hit_zone_name')->nullable();

            // Attacker
            $table->string('killer_name')->nullable();
            $table->uuid('killer_uuid')->nullable();
            $table->integer('killer_id')->nullable();
            $table->string('killer_faction')->nullable();

            // Victim
            $table->string('victim_name')->nullable();
            $table->uuid('victim_uuid')->nullable();
            $table->integer('victim_id')->nullable();
            $table->string('victim_faction')->nullable();

            $table->string('weapon_name')->nullable();
            $table->decimal('distance', 10, 2)->nullable();
            $table->boolean('is_friendly_fire')->default(false);

            $table->timestamp('event_timestamp')->nullable();
            $table->timestamps();

            $table->index('killer_uuid');
            $table->index('victim_uuid');
            $table->index('event_timestamp');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('damage_events');
    }
};
