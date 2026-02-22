<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PlayerGrenade extends Model
{
    protected $fillable = [
        'server_id',
        'player_name',
        'player_uuid',
        'player_id',
        'player_platform',
        'player_faction',
        'grenade_type',
        'position',
        'event_timestamp',
    ];

    protected $casts = [
        'position' => 'array',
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
