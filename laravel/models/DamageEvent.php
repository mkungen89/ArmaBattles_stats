<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class DamageEvent extends Model
{
    protected $fillable = [
        'server_id',
        'damage_type',
        'damage_amount',
        'hit_zone_name',
        'killer_name',
        'killer_uuid',
        'killer_id',
        'killer_faction',
        'victim_name',
        'victim_uuid',
        'victim_id',
        'victim_faction',
        'weapon_name',
        'distance',
        'is_friendly_fire',
        'event_timestamp',
    ];

    protected $casts = [
        'damage_amount' => 'decimal:2',
        'distance' => 'decimal:2',
        'is_friendly_fire' => 'boolean',
        'event_timestamp' => 'datetime',
    ];

    public function server(): BelongsTo
    {
        return $this->belongsTo(Server::class);
    }
}
