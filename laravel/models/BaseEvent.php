<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class BaseEvent extends Model
{
    protected $fillable = [
        'server_id',
        'event_type',
        'base_name',
        'position',
        'player_name',
        'player_uuid',
        'player_id',
        'player_faction',
        'xp_awarded',
        'capturing_faction',
        'previous_faction',
        'player_count',
        'player_ids',
        'player_names',
        'event_timestamp',
    ];

    protected $casts = [
        'position' => 'array',
        'player_ids' => 'array',
        'player_names' => 'array',
        'event_timestamp' => 'datetime',
    ];

    public function server(): BelongsTo
    {
        return $this->belongsTo(Server::class);
    }

    public function scopeCaptures($query)
    {
        return $query->where('event_type', 'BASE_CAPTURED');
    }

    public function scopeSeized($query)
    {
        return $query->where('event_type', 'BASE_SEIZED');
    }
}
