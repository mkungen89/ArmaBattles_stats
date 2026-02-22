<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Player extends Model
{
    protected $fillable = [
        'uuid',
        'name',
        'platform',
        'profile_name',
        'total_kills',
        'total_deaths',
        'total_ai_kills',
        'total_team_kills',
        'total_roadkills',
        'total_xp',
        'total_playtime_seconds',
        'total_walking_distance',
        'total_vehicle_distance',
        'total_rounds_fired',
        'total_grenades_thrown',
        'total_heals',
        'total_base_captures',
        'first_seen_at',
        'last_seen_at',
    ];

    protected $casts = [
        'first_seen_at' => 'datetime',
        'last_seen_at' => 'datetime',
        'total_walking_distance' => 'decimal:2',
        'total_vehicle_distance' => 'decimal:2',
    ];

    // Computed attributes
    public function getKdRatioAttribute(): float
    {
        if ($this->total_deaths === 0) {
            return (float) $this->total_kills;
        }
        return round($this->total_kills / $this->total_deaths, 2);
    }

    public function getPlaytimeHoursAttribute(): float
    {
        return round($this->total_playtime_seconds / 3600, 1);
    }

    // Relationships
    public function kills(): HasMany
    {
        return $this->hasMany(PlayerKill::class, 'killer_uuid', 'uuid');
    }

    public function deaths(): HasMany
    {
        return $this->hasMany(PlayerKill::class, 'victim_uuid', 'uuid');
    }

    public function connections(): HasMany
    {
        return $this->hasMany(Connection::class, 'player_uuid', 'uuid');
    }

    public function xpEvents(): HasMany
    {
        return $this->hasMany(XpEvent::class, 'player_uuid', 'uuid');
    }

    public function shootingEvents(): HasMany
    {
        return $this->hasMany(PlayerShooting::class, 'player_uuid', 'uuid');
    }

    public function distanceEvents(): HasMany
    {
        return $this->hasMany(PlayerDistance::class, 'player_uuid', 'uuid');
    }

    public function healingEvents(): HasMany
    {
        return $this->hasMany(PlayerHealing::class, 'healer_uuid', 'uuid');
    }

    public function grenadeEvents(): HasMany
    {
        return $this->hasMany(PlayerGrenade::class, 'player_uuid', 'uuid');
    }

    public function gmSessions(): HasMany
    {
        return $this->hasMany(GmSession::class, 'player_uuid', 'uuid');
    }

    // Scopes
    public function scopeActive($query)
    {
        return $query->where('last_seen_at', '>=', now()->subDays(30));
    }

    public function scopeTopKillers($query, $limit = 10)
    {
        return $query->orderByDesc('total_kills')->limit($limit);
    }

    public function scopeTopXp($query, $limit = 10)
    {
        return $query->orderByDesc('total_xp')->limit($limit);
    }

    // Static methods
    public static function findOrCreateByUuid(string $uuid, array $attributes = []): self
    {
        return static::firstOrCreate(
            ['uuid' => $uuid],
            array_merge($attributes, ['first_seen_at' => now()])
        );
    }
}
