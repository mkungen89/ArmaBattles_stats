<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Connection extends Model
{
    protected $fillable = [
        'server_id',
        'event_type',
        'player_name',
        'player_uuid',
        'player_id',
        'player_platform',
        'player_faction',
        'profile_name',
        'event_timestamp',
    ];

    protected $casts = [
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

    public function scopeConnects($query)
    {
        return $query->where('event_type', 'PLAYER_CONNECTED');
    }

    public function scopeDisconnects($query)
    {
        return $query->where('event_type', 'PLAYER_DISCONNECTED');
    }
}
