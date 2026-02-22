<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ServerStatus extends Model
{
    protected $table = 'server_status';

    protected $fillable = [
        'server_id',
        'server_name',
        'map',
        'players',
        'max_players',
        'ping',
        'event_timestamp',
    ];

    protected $casts = [
        'event_timestamp' => 'datetime',
    ];

    public function server(): BelongsTo
    {
        return $this->belongsTo(Server::class);
    }
}
