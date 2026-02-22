<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('player_healing', function (Blueprint $table) {
            $table->id();
            $table->foreignId('server_id')->constrained()->onDelete('cascade');

            // Healer
            $table->string('healer_name');
            $table->uuid('healer_uuid')->nullable();
            $table->integer('healer_id')->nullable();
            $table->string('healer_platform')->nullable();
            $table->string('healer_faction')->nullable();

            // Patient
            $table->string('patient_name')->nullable();
            $table->uuid('patient_uuid')->nullable();
            $table->integer('patient_id')->nullable();
            $table->string('patient_platform')->nullable();
            $table->string('patient_faction')->nullable();
            $table->boolean('patient_is_ai')->default(false);

            $table->string('action')->nullable(); // BANDAGE, MORPHINE, TOURNIQUET, etc.
            $table->string('item')->nullable();
            $table->boolean('is_self')->default(false);

            $table->timestamp('event_timestamp')->nullable();
            $table->timestamps();

            $table->index('healer_uuid');
            $table->index('patient_uuid');
            $table->index('event_timestamp');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('player_healing');
    }
};
