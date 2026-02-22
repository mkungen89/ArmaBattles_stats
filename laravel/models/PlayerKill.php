<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PlayerKill extends Model
{
    protected $fillable = [
        'server_id',
        'killer_name',
        'killer_uuid',
        'killer_faction',
        'killer_id',
        'killer_platform',
        'killer_role',
        'killer_position',
        'killer_in_vehicle',
        'killer_vehicle',
        'killer_vehicle_prefab',
        'victim_name',
        'victim_uuid',
        'victim_faction',
        'victim_id',
        'victim_is_ai',
        'victim_role',
        'victim_position',
        'victim_platform',
        'ai_type',
        'weapon_name',
        'weapon_type',
        'damage_type',
        'kill_distance',
        'is_team_kill',
        'is_roadkill',
        'event_type',
        'event_timestamp',
    ];

    protected $casts = [
        'killer_position' => 'array',
        'victim_position' => 'array',
        'killer_in_vehicle' => 'boolean',
        'victim_is_ai' => 'boolean',
        'is_team_kill' => 'boolean',
        'is_roadkill' => 'boolean',
        'kill_distance' => 'decimal:2',
        'event_timestamp' => 'datetime',
    ];

    public function server(): BelongsTo
    {
        return $this->belongsTo(Server::class);
    }

    public function killer(): BelongsTo
    {
        return $this->belongsTo(Player::class, 'killer_uuid', 'uuid');
    }

    public function victim(): BelongsTo
    {
        return $this->belongsTo(Player::class, 'victim_uuid', 'uuid');
    }

    // Scopes
    public function scopePvp($query)
    {
        return $query->where('victim_is_ai', false);
    }

    public function scopeAi($query)
    {
        return $query->where('victim_is_ai', true);
    }

    public function scopeTeamKills($query)
    {
        return $query->where('is_team_kill', true);
    }

    public function scopeRoadkills($query)
    {
        return $query->where('is_roadkill', true);
    }

    public function scopeByWeapon($query, string $weapon)
    {
        return $query->where('weapon_name', $weapon);
    }

    public function scopeRecent($query, int $hours = 24)
    {
        return $query->where('event_timestamp', '>=', now()->subHours($hours));
    }
}
