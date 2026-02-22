<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PlayerShooting extends Model
{
    protected $table = 'player_shooting';

    protected $fillable = [
        'server_id',
        'player_name',
        'player_uuid',
        'player_id',
        'player_platform',
        'player_faction',
        'weapons',
        'total_rounds',
        'event_timestamp',
    ];

    protected $casts = [
        'weapons' => 'array',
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
