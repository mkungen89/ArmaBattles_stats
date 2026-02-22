<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use App\Models\{
    Server, Player, PlayerKill, Connection, BaseEvent, BuildingEvent,
    ConsciousnessEvent, GroupEvent, XpEvent, DamageEvent, ChatEvent,
    EditorAction, GmSession, PlayerShooting, PlayerDistance, PlayerHealing,
    PlayerGrenade, SupplyDelivery, ServerStatus
};

class StatsController extends Controller
{
    // ==================== WRITE ENDPOINTS (from game server) ====================

    public function storeServerStatus(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'server_id' => 'required|exists:servers,id',
            'server_name' => 'nullable|string',
            'map' => 'nullable|string',
            'players' => 'required|integer',
            'max_players' => 'required|integer',
            'ping' => 'nullable|integer',
            'timestamp' => 'nullable|date',
        ]);

        ServerStatus::create([
            ...$validated,
            'event_timestamp' => $validated['timestamp'] ?? now(),
        ]);

        return response()->json(['success' => true]);
    }

    public function storeKill(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'server_id' => 'required|exists:servers,id',
            'killer_name' => 'nullable|string',
            'killer_uuid' => 'nullable|uuid',
            'killer_faction' => 'nullable|string',
            'killer_id' => 'nullable|integer',
            'killer_platform' => 'nullable|string',
            'killer_role' => 'nullable|string',
            'killer_position' => 'nullable|array',
            'killer_in_vehicle' => 'nullable|boolean',
            'killer_vehicle' => 'nullable|string',
            'killer_vehicle_prefab' => 'nullable|string',
            'victim_name' => 'nullable|string',
            'victim_uuid' => 'nullable|uuid',
            'victim_faction' => 'nullable|string',
            'victim_id' => 'nullable|integer',
            'victim_is_ai' => 'nullable|boolean',
            'victim_role' => 'nullable|string',
            'victim_position' => 'nullable|array',
            'victim_platform' => 'nullable|string',
            'ai_type' => 'nullable|string',
            'weapon_name' => 'nullable|string',
            'weapon_type' => 'nullable|string',
            'damage_type' => 'nullable|string',
            'kill_distance' => 'nullable|numeric',
            'is_team_kill' => 'nullable|boolean',
            'is_roadkill' => 'nullable|boolean',
            'event_type' => 'nullable|string',
            'timestamp' => 'nullable|date',
        ]);

        PlayerKill::create([
            ...$validated,
            'event_timestamp' => $validated['timestamp'] ?? now(),
        ]);

        // Update player stats
        $this->updatePlayerOnKill($validated);

        return response()->json(['success' => true]);
    }

    public function storeConnection(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'server_id' => 'required|exists:servers,id',
            'event_type' => 'required|string',
            'player_name' => 'required|string',
            'player_uuid' => 'nullable|uuid',
            'player_id' => 'nullable|integer',
            'player_platform' => 'nullable|string',
            'player_faction' => 'nullable|string',
            'profile_name' => 'nullable|string',
            'timestamp' => 'nullable|date',
        ]);

        Connection::create([
            ...$validated,
            'event_timestamp' => $validated['timestamp'] ?? now(),
        ]);

        // Create or update player
        if ($validated['player_uuid']) {
            Player::updateOrCreate(
                ['uuid' => $validated['player_uuid']],
                [
                    'name' => $validated['player_name'],
                    'platform' => $validated['player_platform'] ?? null,
                    'profile_name' => $validated['profile_name'] ?? null,
                    'last_seen_at' => now(),
                    'first_seen_at' => now(),
                ]
            );
        }

        return response()->json(['success' => true]);
    }

    public function storeBaseEvent(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'server_id' => 'required|exists:servers,id',
            'event_type' => 'required|string',
            'base_name' => 'required|string',
            'position' => 'nullable|array',
            'player_name' => 'nullable|string',
            'player_uuid' => 'nullable|uuid',
            'player_id' => 'nullable|integer',
            'player_faction' => 'nullable|string',
            'xp_awarded' => 'nullable|integer',
            'capturing_faction' => 'nullable|string',
            'previous_faction' => 'nullable|string',
            'player_count' => 'nullable|integer',
            'player_ids' => 'nullable|array',
            'player_names' => 'nullable|array',
            'timestamp' => 'nullable|date',
        ]);

        BaseEvent::create([
            ...$validated,
            'event_timestamp' => $validated['timestamp'] ?? now(),
        ]);

        return response()->json(['success' => true]);
    }

    public function storeBuildingEvent(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'server_id' => 'required|exists:servers,id',
            'event_type' => 'required|string',
            'player_name' => 'required|string',
            'player_uuid' => 'nullable|uuid',
            'player_id' => 'nullable|integer',
            'player_platform' => 'nullable|string',
            'player_faction' => 'nullable|string',
            'composition_name' => 'nullable|string',
            'composition_type' => 'nullable|string',
            'prefab_id' => 'nullable|string',
            'provider' => 'nullable|string',
            'position' => 'nullable|array',
            'timestamp' => 'nullable|date',
        ]);

        BuildingEvent::create([
            ...$validated,
            'event_timestamp' => $validated['timestamp'] ?? now(),
        ]);

        return response()->json(['success' => true]);
    }

    public function storeConsciousnessEvent(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'server_id' => 'required|exists:servers,id',
            'event_type' => 'required|string',
            'player_name' => 'required|string',
            'player_uuid' => 'nullable|uuid',
            'player_id' => 'nullable|integer',
            'player_faction' => 'nullable|string',
            'state' => 'nullable|string',
            'position' => 'nullable|array',
            'knocker_name' => 'nullable|string',
            'knocker_uuid' => 'nullable|uuid',
            'knocker_id' => 'nullable|integer',
            'knocker_faction' => 'nullable|string',
            'is_friendly_knock' => 'nullable|boolean',
            'is_self_knock' => 'nullable|boolean',
            'timestamp' => 'nullable|date',
        ]);

        ConsciousnessEvent::create([
            ...$validated,
            'event_timestamp' => $validated['timestamp'] ?? now(),
        ]);

        return response()->json(['success' => true]);
    }

    public function storeGroupEvent(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'server_id' => 'required|exists:servers,id',
            'event_type' => 'required|string',
            'player_name' => 'required|string',
            'player_uuid' => 'nullable|uuid',
            'player_id' => 'nullable|integer',
            'player_faction' => 'nullable|string',
            'group_name' => 'nullable|string',
            'timestamp' => 'nullable|date',
        ]);

        GroupEvent::create([
            ...$validated,
            'event_timestamp' => $validated['timestamp'] ?? now(),
        ]);

        return response()->json(['success' => true]);
    }

    public function storeXpEvent(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'server_id' => 'required|exists:servers,id',
            'player_name' => 'required|string',
            'player_uuid' => 'nullable|uuid',
            'player_id' => 'nullable|integer',
            'player_faction' => 'nullable|string',
            'reward_type' => 'required|string',
            'reward_type_raw' => 'nullable|string',
            'xp_amount' => 'required|integer',
            'timestamp' => 'nullable|date',
        ]);

        XpEvent::create([
            ...$validated,
            'event_timestamp' => $validated['timestamp'] ?? now(),
        ]);

        // Update player total XP
        if ($validated['player_uuid']) {
            Player::where('uuid', $validated['player_uuid'])
                ->increment('total_xp', $validated['xp_amount']);
        }

        return response()->json(['success' => true]);
    }

    public function storeDamageEvent(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'events' => 'required|array',
            'events.*.server_id' => 'required|exists:servers,id',
            'events.*.damage_type' => 'nullable|string',
            'events.*.damage_amount' => 'nullable|numeric',
            'events.*.hit_zone_name' => 'nullable|string',
            'events.*.killer_name' => 'nullable|string',
            'events.*.killer_uuid' => 'nullable|uuid',
            'events.*.killer_id' => 'nullable|integer',
            'events.*.killer_faction' => 'nullable|string',
            'events.*.victim_name' => 'nullable|string',
            'events.*.victim_uuid' => 'nullable|uuid',
            'events.*.victim_id' => 'nullable|integer',
            'events.*.victim_faction' => 'nullable|string',
            'events.*.weapon_name' => 'nullable|string',
            'events.*.distance' => 'nullable|numeric',
            'events.*.is_friendly_fire' => 'nullable|boolean',
            'events.*.timestamp' => 'nullable|date',
        ]);

        foreach ($validated['events'] as $event) {
            DamageEvent::create([
                ...$event,
                'event_timestamp' => $event['timestamp'] ?? now(),
            ]);
        }

        return response()->json(['success' => true]);
    }

    public function storeChatEvent(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'server_id' => 'required|exists:servers,id',
            'player_name' => 'required|string',
            'player_uuid' => 'nullable|uuid',
            'player_id' => 'nullable|integer',
            'message' => 'required|string',
            'channel' => 'nullable|string',
            'timestamp' => 'nullable|date',
        ]);

        ChatEvent::create([
            ...$validated,
            'event_timestamp' => $validated['timestamp'] ?? now(),
        ]);

        return response()->json(['success' => true]);
    }

    public function storeEditorAction(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'server_id' => 'required|exists:servers,id',
            'player_name' => 'required|string',
            'player_uuid' => 'nullable|uuid',
            'player_id' => 'nullable|integer',
            'action' => 'required|string',
            'hovered_entity_component_name' => 'nullable|string',
            'hovered_entity_component_owner_id' => 'nullable|integer',
            'selected_entity_components_owners_ids' => 'nullable|array',
            'selected_entity_components_names' => 'nullable|array',
            'timestamp' => 'nullable|date',
        ]);

        EditorAction::create([
            ...$validated,
            'event_timestamp' => $validated['timestamp'] ?? now(),
        ]);

        return response()->json(['success' => true]);
    }

    public function storeGmSession(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'server_id' => 'required|exists:servers,id',
            'event_type' => 'required|string',
            'player_name' => 'required|string',
            'player_uuid' => 'nullable|uuid',
            'player_id' => 'nullable|integer',
            'duration' => 'nullable|integer',
            'timestamp' => 'nullable|date',
        ]);

        GmSession::create([
            ...$validated,
            'event_timestamp' => $validated['timestamp'] ?? now(),
        ]);

        return response()->json(['success' => true]);
    }

    public function storeShooting(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'server_id' => 'required|exists:servers,id',
            'player_name' => 'required|string',
            'player_uuid' => 'nullable|uuid',
            'player_id' => 'nullable|integer',
            'player_platform' => 'nullable|string',
            'player_faction' => 'nullable|string',
            'weapons' => 'nullable|array',
            'total_rounds' => 'required|integer',
            'timestamp' => 'nullable|date',
        ]);

        PlayerShooting::create([
            ...$validated,
            'event_timestamp' => $validated['timestamp'] ?? now(),
        ]);

        // Update player total rounds
        if ($validated['player_uuid']) {
            Player::where('uuid', $validated['player_uuid'])
                ->increment('total_rounds_fired', $validated['total_rounds']);
        }

        return response()->json(['success' => true]);
    }

    public function storeDistance(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'server_id' => 'required|exists:servers,id',
            'player_name' => 'required|string',
            'player_uuid' => 'nullable|uuid',
            'player_id' => 'nullable|integer',
            'player_platform' => 'nullable|string',
            'player_faction' => 'nullable|string',
            'walking_distance' => 'nullable|numeric',
            'walking_time_seconds' => 'nullable|integer',
            'total_vehicle_distance' => 'nullable|numeric',
            'total_vehicle_time_seconds' => 'nullable|integer',
            'vehicles' => 'nullable|array',
            'is_final_log' => 'nullable|boolean',
            'timestamp' => 'nullable|date',
        ]);

        PlayerDistance::create([
            ...$validated,
            'event_timestamp' => $validated['timestamp'] ?? now(),
        ]);

        return response()->json(['success' => true]);
    }

    public function storeHealing(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'server_id' => 'required|exists:servers,id',
            'healer_name' => 'required|string',
            'healer_uuid' => 'nullable|uuid',
            'healer_id' => 'nullable|integer',
            'healer_platform' => 'nullable|string',
            'healer_faction' => 'nullable|string',
            'patient_name' => 'nullable|string',
            'patient_uuid' => 'nullable|uuid',
            'patient_id' => 'nullable|integer',
            'patient_platform' => 'nullable|string',
            'patient_faction' => 'nullable|string',
            'patient_is_ai' => 'nullable|boolean',
            'action' => 'nullable|string',
            'item' => 'nullable|string',
            'is_self' => 'nullable|boolean',
            'timestamp' => 'nullable|date',
        ]);

        PlayerHealing::create([
            ...$validated,
            'event_timestamp' => $validated['timestamp'] ?? now(),
        ]);

        // Update player total heals
        if ($validated['healer_uuid']) {
            Player::where('uuid', $validated['healer_uuid'])
                ->increment('total_heals');
        }

        return response()->json(['success' => true]);
    }

    public function storeGrenade(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'server_id' => 'required|exists:servers,id',
            'player_name' => 'required|string',
            'player_uuid' => 'nullable|uuid',
            'player_id' => 'nullable|integer',
            'player_platform' => 'nullable|string',
            'player_faction' => 'nullable|string',
            'grenade_type' => 'required|string',
            'position' => 'nullable|array',
            'timestamp' => 'nullable|date',
        ]);

        PlayerGrenade::create([
            ...$validated,
            'event_timestamp' => $validated['timestamp'] ?? now(),
        ]);

        // Update player total grenades
        if ($validated['player_uuid']) {
            Player::where('uuid', $validated['player_uuid'])
                ->increment('total_grenades_thrown');
        }

        return response()->json(['success' => true]);
    }

    public function storeSupplies(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'server_id' => 'required|exists:servers,id',
            'player_name' => 'required|string',
            'player_uuid' => 'nullable|uuid',
            'player_id' => 'nullable|integer',
            'player_faction' => 'nullable|string',
            'position' => 'nullable|array',
            'estimated_amount' => 'nullable|integer',
            'xp_awarded' => 'nullable|integer',
            'timestamp' => 'nullable|date',
        ]);

        SupplyDelivery::create([
            ...$validated,
            'event_timestamp' => $validated['timestamp'] ?? now(),
        ]);

        return response()->json(['success' => true]);
    }

    // ==================== READ ENDPOINTS (for website) ====================

    public function getServers(): JsonResponse
    {
        $servers = Server::with('latestStatus')->where('is_active', true)->get();
        return response()->json($servers);
    }

    public function getServer(int $id): JsonResponse
    {
        $server = Server::with('latestStatus')->findOrFail($id);
        return response()->json($server);
    }

    public function getServerStatus(int $id): JsonResponse
    {
        $status = ServerStatus::where('server_id', $id)
            ->latest('event_timestamp')
            ->first();
        return response()->json($status);
    }

    public function getServerPlayers(Request $request, int $id): JsonResponse
    {
        $connections = Connection::where('server_id', $id)
            ->where('event_type', 'PLAYER_CONNECTED')
            ->where('event_timestamp', '>=', now()->subHours(24))
            ->with('player')
            ->get()
            ->unique('player_uuid');

        return response()->json($connections);
    }

    public function getPlayers(Request $request): JsonResponse
    {
        $query = Player::query();

        if ($request->has('search')) {
            $query->where('name', 'like', '%' . $request->search . '%');
        }

        if ($request->has('platform')) {
            $query->where('platform', $request->platform);
        }

        $players = $query->orderByDesc('total_kills')
            ->paginate($request->get('per_page', 50));

        return response()->json($players);
    }

    public function getPlayer(string $id): JsonResponse
    {
        $player = Player::where('id', $id)
            ->orWhere('uuid', $id)
            ->firstOrFail();

        return response()->json($player);
    }

    public function getPlayerStats(string $id): JsonResponse
    {
        $player = Player::where('id', $id)
            ->orWhere('uuid', $id)
            ->firstOrFail();

        $stats = [
            'player' => $player,
            'kd_ratio' => $player->kd_ratio,
            'playtime_hours' => $player->playtime_hours,
            'recent_kills' => $player->kills()->recent(24)->count(),
            'recent_deaths' => $player->deaths()->recent(24)->count(),
            'favorite_weapon' => PlayerKill::where('killer_uuid', $player->uuid)
                ->selectRaw('weapon_name, COUNT(*) as count')
                ->groupBy('weapon_name')
                ->orderByDesc('count')
                ->first(),
        ];

        return response()->json($stats);
    }

    public function getPlayerKills(Request $request, string $id): JsonResponse
    {
        $player = Player::where('id', $id)->orWhere('uuid', $id)->firstOrFail();

        $kills = PlayerKill::where('killer_uuid', $player->uuid)
            ->orderByDesc('event_timestamp')
            ->paginate($request->get('per_page', 50));

        return response()->json($kills);
    }

    public function getPlayerDeaths(Request $request, string $id): JsonResponse
    {
        $player = Player::where('id', $id)->orWhere('uuid', $id)->firstOrFail();

        $deaths = PlayerKill::where('victim_uuid', $player->uuid)
            ->orderByDesc('event_timestamp')
            ->paginate($request->get('per_page', 50));

        return response()->json($deaths);
    }

    public function getPlayerConnections(Request $request, string $id): JsonResponse
    {
        $player = Player::where('id', $id)->orWhere('uuid', $id)->firstOrFail();

        $connections = Connection::where('player_uuid', $player->uuid)
            ->orderByDesc('event_timestamp')
            ->paginate($request->get('per_page', 50));

        return response()->json($connections);
    }

    public function getPlayerXp(Request $request, string $id): JsonResponse
    {
        $player = Player::where('id', $id)->orWhere('uuid', $id)->firstOrFail();

        $xp = XpEvent::where('player_uuid', $player->uuid)
            ->orderByDesc('event_timestamp')
            ->paginate($request->get('per_page', 50));

        return response()->json($xp);
    }

    public function getPlayerDistance(Request $request, string $id): JsonResponse
    {
        $player = Player::where('id', $id)->orWhere('uuid', $id)->firstOrFail();

        $distance = PlayerDistance::where('player_uuid', $player->uuid)
            ->orderByDesc('event_timestamp')
            ->paginate($request->get('per_page', 50));

        return response()->json($distance);
    }

    public function getPlayerShooting(Request $request, string $id): JsonResponse
    {
        $player = Player::where('id', $id)->orWhere('uuid', $id)->firstOrFail();

        $shooting = PlayerShooting::where('player_uuid', $player->uuid)
            ->orderByDesc('event_timestamp')
            ->paginate($request->get('per_page', 50));

        return response()->json($shooting);
    }

    // ==================== LEADERBOARDS ====================

    public function getKillsLeaderboard(Request $request): JsonResponse
    {
        $players = Player::orderByDesc('total_kills')
            ->limit($request->get('limit', 100))
            ->get(['id', 'uuid', 'name', 'platform', 'total_kills', 'total_deaths']);

        return response()->json($players);
    }

    public function getDeathsLeaderboard(Request $request): JsonResponse
    {
        $players = Player::orderByDesc('total_deaths')
            ->limit($request->get('limit', 100))
            ->get(['id', 'uuid', 'name', 'platform', 'total_kills', 'total_deaths']);

        return response()->json($players);
    }

    public function getKdLeaderboard(Request $request): JsonResponse
    {
        $players = Player::where('total_kills', '>=', 10)
            ->selectRaw('*, (total_kills / GREATEST(total_deaths, 1)) as kd_ratio')
            ->orderByDesc('kd_ratio')
            ->limit($request->get('limit', 100))
            ->get();

        return response()->json($players);
    }

    public function getPlaytimeLeaderboard(Request $request): JsonResponse
    {
        $players = Player::orderByDesc('total_playtime_seconds')
            ->limit($request->get('limit', 100))
            ->get(['id', 'uuid', 'name', 'platform', 'total_playtime_seconds']);

        return response()->json($players);
    }

    public function getXpLeaderboard(Request $request): JsonResponse
    {
        $players = Player::orderByDesc('total_xp')
            ->limit($request->get('limit', 100))
            ->get(['id', 'uuid', 'name', 'platform', 'total_xp']);

        return response()->json($players);
    }

    public function getDistanceLeaderboard(Request $request): JsonResponse
    {
        $players = Player::orderByDesc('total_walking_distance')
            ->limit($request->get('limit', 100))
            ->get(['id', 'uuid', 'name', 'platform', 'total_walking_distance', 'total_vehicle_distance']);

        return response()->json($players);
    }

    public function getRoadkillLeaderboard(Request $request): JsonResponse
    {
        $players = Player::where('total_roadkills', '>', 0)
            ->orderByDesc('total_roadkills')
            ->limit($request->get('limit', 100))
            ->get(['id', 'uuid', 'name', 'platform', 'total_roadkills', 'total_kills']);

        return response()->json($players);
    }

    // ==================== EVENTS/LOGS ====================

    public function getKills(Request $request): JsonResponse
    {
        $query = PlayerKill::with(['server']);

        if ($request->has('server_id')) {
            $query->where('server_id', $request->server_id);
        }

        if ($request->has('weapon')) {
            $query->where('weapon_name', $request->weapon);
        }

        if ($request->has('pvp_only') && $request->pvp_only) {
            $query->pvp();
        }

        $kills = $query->orderByDesc('event_timestamp')
            ->paginate($request->get('per_page', 50));

        return response()->json($kills);
    }

    public function getConnections(Request $request): JsonResponse
    {
        $query = Connection::with(['server', 'player']);

        if ($request->has('server_id')) {
            $query->where('server_id', $request->server_id);
        }

        $connections = $query->orderByDesc('event_timestamp')
            ->paginate($request->get('per_page', 50));

        return response()->json($connections);
    }

    public function getBaseEvents(Request $request): JsonResponse
    {
        $query = BaseEvent::with(['server']);

        if ($request->has('server_id')) {
            $query->where('server_id', $request->server_id);
        }

        $events = $query->orderByDesc('event_timestamp')
            ->paginate($request->get('per_page', 50));

        return response()->json($events);
    }

    public function getChatMessages(Request $request): JsonResponse
    {
        $query = ChatEvent::with(['server', 'player']);

        if ($request->has('server_id')) {
            $query->where('server_id', $request->server_id);
        }

        if ($request->has('channel')) {
            $query->where('channel', $request->channel);
        }

        $messages = $query->orderByDesc('event_timestamp')
            ->paginate($request->get('per_page', 50));

        return response()->json($messages);
    }

    public function getGmSessions(Request $request): JsonResponse
    {
        $query = GmSession::with(['server', 'player']);

        if ($request->has('server_id')) {
            $query->where('server_id', $request->server_id);
        }

        $sessions = $query->orderByDesc('event_timestamp')
            ->paginate($request->get('per_page', 50));

        return response()->json($sessions);
    }

    // ==================== STATISTICS ====================

    public function getOverview(Request $request): JsonResponse
    {
        $serverId = $request->get('server_id');

        $stats = [
            'total_players' => Player::count(),
            'active_players_24h' => Player::where('last_seen_at', '>=', now()->subHours(24))->count(),
            'total_kills' => PlayerKill::when($serverId, fn($q) => $q->where('server_id', $serverId))->count(),
            'total_pvp_kills' => PlayerKill::when($serverId, fn($q) => $q->where('server_id', $serverId))->pvp()->count(),
            'total_ai_kills' => PlayerKill::when($serverId, fn($q) => $q->where('server_id', $serverId))->ai()->count(),
            'total_base_captures' => BaseEvent::when($serverId, fn($q) => $q->where('server_id', $serverId))->captures()->count(),
            'kills_today' => PlayerKill::when($serverId, fn($q) => $q->where('server_id', $serverId))
                ->where('event_timestamp', '>=', now()->startOfDay())->count(),
        ];

        return response()->json($stats);
    }

    public function getWeaponStats(Request $request): JsonResponse
    {
        $weapons = PlayerKill::selectRaw('weapon_name, COUNT(*) as kills, AVG(kill_distance) as avg_distance')
            ->whereNotNull('weapon_name')
            ->when($request->has('server_id'), fn($q) => $q->where('server_id', $request->server_id))
            ->groupBy('weapon_name')
            ->orderByDesc('kills')
            ->limit($request->get('limit', 50))
            ->get();

        return response()->json($weapons);
    }

    public function getFactionStats(Request $request): JsonResponse
    {
        $factions = PlayerKill::selectRaw('killer_faction, COUNT(*) as kills')
            ->whereNotNull('killer_faction')
            ->when($request->has('server_id'), fn($q) => $q->where('server_id', $request->server_id))
            ->groupBy('killer_faction')
            ->orderByDesc('kills')
            ->get();

        return response()->json($factions);
    }

    public function getBaseStats(Request $request): JsonResponse
    {
        $bases = BaseEvent::selectRaw('base_name, COUNT(*) as captures')
            ->where('event_type', 'BASE_CAPTURED')
            ->when($request->has('server_id'), fn($q) => $q->where('server_id', $request->server_id))
            ->groupBy('base_name')
            ->orderByDesc('captures')
            ->get();

        return response()->json($bases);
    }

    // ==================== HELPERS ====================

    private function updatePlayerOnKill(array $data): void
    {
        // Update killer stats
        if (!empty($data['killer_uuid'])) {
            $update = ['total_kills' => \DB::raw('total_kills + 1')];

            if ($data['victim_is_ai'] ?? false) {
                $update['total_ai_kills'] = \DB::raw('total_ai_kills + 1');
            }

            if ($data['is_team_kill'] ?? false) {
                $update['total_team_kills'] = \DB::raw('total_team_kills + 1');
            }

            if ($data['is_roadkill'] ?? false) {
                $update['total_roadkills'] = \DB::raw('total_roadkills + 1');
            }

            Player::where('uuid', $data['killer_uuid'])->update($update);
        }

        // Update victim stats (deaths)
        if (!empty($data['victim_uuid']) && !($data['victim_is_ai'] ?? false)) {
            Player::where('uuid', $data['victim_uuid'])
                ->increment('total_deaths');
        }
    }
}
