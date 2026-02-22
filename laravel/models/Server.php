<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Server extends Model
{
    protected $fillable = [
        'name',
        'ip',
        'port',
        'query_port',
        'map',
        'max_players',
        'is_active',
    ];

    protected $casts = [
        'is_active' => 'boolean',
    ];

    public function kills(): HasMany
    {
        return $this->hasMany(PlayerKill::class);
    }

    public function connections(): HasMany
    {
        return $this->hasMany(Connection::class);
    }

    public function baseEvents(): HasMany
    {
        return $this->hasMany(BaseEvent::class);
    }

    public function statusHistory(): HasMany
    {
        return $this->hasMany(ServerStatus::class);
    }

    public function latestStatus()
    {
        return $this->hasOne(ServerStatus::class)->latestOfMany('event_timestamp');
    }
}
