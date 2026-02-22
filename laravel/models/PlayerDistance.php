<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PlayerDistance extends Model
{
    protected $table = 'player_distance';

    protected $fillable = [
        'server_id',
        'player_name',
        'player_uuid',
        'player_id',
        'player_platform',
        'player_faction',
        'walking_distance',
        'walking_time_seconds',
        'total_vehicle_distance',
        'total_vehicle_time_seconds',
        'vehicles',
        'is_final_log',
        'event_timestamp',
    ];

    protected $casts = [
        'vehicles' => 'array',
        'is_final_log' => 'boolean',
        'walking_distance' => 'decimal:2',
        'total_vehicle_distance' => 'decimal:2',
        'event_timestamp' => 'datetime',
    ];

    public function server(): BelongsTo
    {
        return $this->belongsTo(Server::class);
    }

    public function player(): BelongsTo
    {
        return $this->belongsTo(Player::class, 'player_uuid', 'uuid');
    }
}
