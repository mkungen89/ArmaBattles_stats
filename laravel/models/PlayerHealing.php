<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PlayerHealing extends Model
{
    protected $table = 'player_healing';

    protected $fillable = [
        'server_id',
        'healer_name',
        'healer_uuid',
        'healer_id',
        'healer_platform',
        'healer_faction',
        'patient_name',
        'patient_uuid',
        'patient_id',
        'patient_platform',
        'patient_faction',
        'patient_is_ai',
        'action',
        'item',
        'is_self',
        'event_timestamp',
    ];

    protected $casts = [
        'patient_is_ai' => 'boolean',
        'is_self' => 'boolean',
        'event_timestamp' => 'datetime',
    ];

    public function server(): BelongsTo
    {
        return $this->belongsTo(Server::class);
    }

    public function healer(): BelongsTo
    {
        return $this->belongsTo(Player::class, 'healer_uuid', 'uuid');
    }

    public function patient(): BelongsTo
    {
        return $this->belongsTo(Player::class, 'patient_uuid', 'uuid');
    }
}
