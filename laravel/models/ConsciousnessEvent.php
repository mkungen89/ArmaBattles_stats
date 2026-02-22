<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ConsciousnessEvent extends Model
{
    protected $fillable = [
        'server_id',
        'event_type',
        'state',
        'player_name',
        'player_uuid',
        'player_id',
        'player_faction',
        'position',
        'knocker_name',
        'knocker_uuid',
        'knocker_id',
        'knocker_faction',
        'is_friendly_knock',
        'is_self_knock',
        'event_timestamp',
    ];

    protected $casts = [
        'position' => 'array',
        'is_friendly_knock' => 'boolean',
        'is_self_knock' => 'boolean',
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

    public function knocker(): BelongsTo
    {
        return $this->belongsTo(Player::class, 'knocker_uuid', 'uuid');
    }
}
