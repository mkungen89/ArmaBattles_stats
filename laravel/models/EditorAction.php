<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class EditorAction extends Model
{
    protected $fillable = [
        'server_id',
        'player_name',
        'player_uuid',
        'player_id',
        'action',
        'hovered_entity_component_name',
        'hovered_entity_component_owner_id',
        'selected_entity_components_owners_ids',
        'selected_entity_components_names',
        'event_timestamp',
    ];

    protected $casts = [
        'selected_entity_components_owners_ids' => 'array',
        'selected_entity_components_names' => 'array',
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
