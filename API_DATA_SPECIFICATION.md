# ArmaBattles Stats - API Data Specifikation

**Base URL:** `https://armabattles.com/api/v1`
**API Token:** `12|0UlksSJmjGuVyIsBrzWCNtDzQfJkExylzOHC6BL940fc26f3`
**Server ID:** `1`

---

## 1. PLAYER KILLS
**Endpoint:** `POST /player-kills`
**Trigger:** När en spelare dödar en annan spelare eller AI
**Frekvens:** Realtid (direkt när kill sker)

### Data som skickas:
```json
{
  "server_id": 1,
  
  // Killer info
  "killer_name": "PlayerName",
  "killer_uuid": "01882faa-7770-4c01-959f-d1f310b657c9",
  "killer_faction": "US",
  "killer_platform": "PC",
  "killer_position": "[x, y, z]",
  
  // Victim info
  "victim_name": "TargetName",
  "victim_uuid": "3ea1a5c5-a7fd-4e9a-b5e3-d6459ef8d982",
  "victim_faction": "USSR",
  "victim_type": "PLAYER" | "AI",
  "victim_platform": "PC",
  "victim_position": "[x, y, z]",
  
  // Weapon info
  "weapon_name": "M16A2",
  "weapon_type": "Rifle",
  "damage_type": "Bullet",
  
  // Kill details
  "kill_distance": 150.5,
  "is_team_kill": false,
  "is_headshot": false,
  "is_roadkill": false,
  "event_type": "PLAYER_KILL",
  "timestamp": "2026-02-12T20:00:00.000Z"
}
```

---

## 2. CONNECTIONS
**Endpoint:** `POST /connections`
**Trigger:** När spelare ansluter/kopplar från
**Frekvens:** Realtid

### Data som skickas:
```json
{
  "server_id": 1,
  "event_type": "CONNECT" | "DISCONNECT",
  "player_name": "PlayerName",
  "player_uuid": "01882faa-7770-4c01-959f-d1f310b657c9",
  "player_id": 1,
  "player_platform": "PC",
  "player_faction": "US",
  "timestamp": "2026-02-12T20:00:00.000Z"
}
```

---

## 3. BASE EVENTS
**Endpoint:** `POST /base-events`
**Trigger:** När baser tas över eller besätts
**Frekvens:** Realtid

### Data som skickas:
```json
{
  "server_id": 1,
  "event_type": "BASE_CAPTURE" | "BASE_SEIZED",
  "base_name": "Morton",
  "position": "[x, y, z]",
  
  // För BASE_SEIZED (individuell spelare)
  "player_name": "PlayerName",
  "player_uuid": "01882faa-7770-4c01-959f-d1f310b657c9",
  "player_id": 1,
  "player_faction": "US",
  "xp_awarded": 500,
  
  // För BASE_CAPTURE (team event)
  "capturing_faction": "US",
  "previous_faction": "USSR",
  "player_count": 3,
  "player_ids": [1, 2, 3],
  "player_names": ["Player1", "Player2", "Player3"],
  
  "timestamp": "2026-02-12T20:00:00.000Z"
}
```

---

## 4. BUILDING EVENTS
**Endpoint:** `POST /building-events`
**Trigger:** När spelare placerar byggnader/fortifikationer
**Frekvens:** Realtid

### Data som skickas:
```json
{
  "server_id": 1,
  "event_type": "BUILDING_PLACED",
  "player_name": "PlayerName",
  "player_uuid": "01882faa-7770-4c01-959f-d1f310b657c9",
  "player_id": 1,
  "player_platform": "PC",
  "player_faction": "US",
  "composition_name": "Sandbag Wall",
  "composition_type": "Fortification",
  "prefab_id": "{ABC123...}",
  "provider": "RJS",
  "position": "[x, y, z]",
  "timestamp": "2026-02-12T20:00:00.000Z"
}
```

---

## 5. CONSCIOUSNESS EVENTS
**Endpoint:** `POST /consciousness-events`
**Trigger:** När spelare blir medvetslösa/vaknar
**Frekvens:** Realtid

### Data som skickas:
```json
{
  "server_id": 1,
  "event_type": "CONSCIOUSNESS_CHANGE",
  "player_name": "PlayerName",
  "player_uuid": "01882faa-7770-4c01-959f-d1f310b657c9",
  "player_id": 1,
  "player_faction": "US",
  "state": "UNCONSCIOUS" | "CONSCIOUS",
  "position": "[x, y, z]",
  
  // Knocker info (vem som slog ner)
  "knocker_name": "EnemyPlayer",
  "knocker_uuid": "3ea1a5c5-a7fd-4e9a-b5e3-d6459ef8d982",
  "knocker_id": 2,
  "knocker_faction": "USSR",
  "is_friendly_knock": false,
  "is_self_knock": false,
  
  "timestamp": "2026-02-12T20:00:00.000Z"
}
```

---

## 6. DISTANCE / PLAYTIME
**Endpoint:** `POST /player-distance`
**Trigger:** Periodiskt när spelare rör sig
**Frekvens:** Varje X minuter (eller vid disconnect)

### Data som skickas:
```json
{
  "server_id": 1,
  "player_name": "PlayerName",
  "player_uuid": "01882faa-7770-4c01-959f-d1f310b657c9",
  "player_id": 1,
  "player_platform": "PC",
  "player_faction": "US",
  "walking_distance": 5420.5,
  "walking_time_seconds": 3600,
  "total_vehicle_distance": 12500.0,
  "total_vehicle_time_seconds": 1800,
  "vehicles": [
    {
      "vehicle_name": "M151",
      "distance": 8000.0,
      "time_seconds": 1200
    }
  ],
  "is_final_log": false,
  "timestamp": "2026-02-12T20:00:00.000Z"
}
```

---

## 7. GRENADE EVENTS
**Endpoint:** `POST /player-grenades`
**Trigger:** När spelare kastar granater
**Frekvens:** Realtid

### Data som skickas:
```json
{
  "server_id": 1,
  "player_name": "PlayerName",
  "player_uuid": "01882faa-7770-4c01-959f-d1f310b657c9",
  "player_id": 1,
  "player_platform": "PC",
  "player_faction": "US",
  "grenade_type": "M67 Grenade",
  "position": "[x, y, z]",
  "timestamp": "2026-02-12T20:00:00.000Z"
}
```

---

## 8. GROUP EVENTS
**Endpoint:** `POST /group-events`
**Trigger:** När spelare går med i/lämnar grupper
**Frekvens:** Realtid

### Data som skickas:
```json
{
  "server_id": 1,
  "event_type": "GROUP_JOINED" | "GROUP_LEFT",
  "player_name": "PlayerName",
  "player_uuid": "01882faa-7770-4c01-959f-d1f310b657c9",
  "player_id": 1,
  "player_faction": "US",
  "group_name": "Atlas Red 1",
  "timestamp": "2026-02-12T20:00:00.000Z"
}
```

---

## 9. HEALING EVENTS
**Endpoint:** `POST /player-healing`
**Trigger:** När spelare använder medicinska förnödenheter
**Frekvens:** Realtid

### Data som skickas:
```json
{
  "server_id": 1,
  "healer_name": "Medic",
  "healer_uuid": "01882faa-7770-4c01-959f-d1f310b657c9",
  "healer_id": 1,
  "healer_platform": "PC",
  "healer_faction": "US",
  "patient_name": "Wounded",
  "patient_uuid": "3ea1a5c5-a7fd-4e9a-b5e3-d6459ef8d982",
  "patient_id": 2,
  "patient_platform": "PC",
  "patient_faction": "US",
  "patient_is_ai": false,
  "action": "BANDAGE_APPLIED",
  "item": "Bandage",
  "is_self": false,
  "timestamp": "2026-02-12T20:00:00.000Z"
}
```

---

## 10. SHOOTING EVENTS
**Endpoint:** `POST /player-shooting`
**Trigger:** Periodiskt när spelare skjuter
**Frekvens:** Varje X minuter eller vid disconnect

### Data som skickas:
```json
{
  "server_id": 1,
  "player_name": "PlayerName",
  "player_uuid": "01882faa-7770-4c01-959f-d1f310b657c9",
  "player_faction": "US",
  "weapons": "[{\"weapon\":\"M16A2\",\"rounds\":120},{\"weapon\":\"M1911\",\"rounds\":14}]",
  "total_rounds": 134,
  "timestamp": "2026-02-12T20:00:00.000Z"
}
```

---

## 11. XP EVENTS
**Endpoint:** `POST /xp-events`
**Trigger:** När spelare tjänar XP
**Frekvens:** Realtid

### Data som skickas:
```json
{
  "server_id": 1,
  "player_name": "PlayerName",
  "player_uuid": "01882faa-7770-4c01-959f-d1f310b657c9",
  "player_id": 1,
  "player_faction": "US",
  "reward_type": "Enemy Kill",
  "reward_type_raw": "ENEMY_KILL",
  "xp_amount": 100,
  "timestamp": "2026-02-12T20:00:00.000Z"
}
```

**XP Reward Types:**
- `ENEMY_KILL` - Döda fiende
- `BASE_CAPTURE` - Ta över bas
- `SUPPLY_DELIVERY` - Leverera supplies
- `VEHICLE_DESTROY` - Förstöra fordon
- Och fler...

---

## 12. SUPPLY DELIVERIES
**Endpoint:** `POST /supply-deliveries`
**Trigger:** När spelare levererar supplies
**Frekvens:** Realtid

### Data som skickas:
```json
{
  "server_id": 1,
  "player_name": "PlayerName",
  "player_uuid": "01882faa-7770-4c01-959f-d1f310b657c9",
  "player_id": 1,
  "player_faction": "US",
  "position": "[x, y, z]",
  "estimated_amount": 500,
  "xp_awarded": 250,
  "timestamp": "2026-02-12T20:00:00.000Z"
}
```

---

## 13. DAMAGE EVENTS (Buffered)
**Endpoint:** `POST /damage-events`
**Trigger:** När spelare tar/ger skada
**Frekvens:** Batch var 10:e sekund (buffrad pga hög frekvens)

### Data som skickas:
```json
{
  "events": [
    {
      "server_id": 1,
      "damage_type": "Bullet",
      "damage_amount": 35.5,
      "hit_zone_name": "Torso",
      "killer_name": "Shooter",
      "killer_uuid": "01882faa-7770-4c01-959f-d1f310b657c9",
      "killer_id": 1,
      "killer_faction": "US",
      "victim_name": "Target",
      "victim_uuid": "3ea1a5c5-a7fd-4e9a-b5e3-d6459ef8d982",
      "victim_id": 2,
      "victim_faction": "USSR",
      "weapon_name": "M16A2",
      "distance": 150.5,
      "is_friendly_fire": false,
      "timestamp": "2026-02-12T20:00:00.000Z"
    }
  ]
}
```

---

## 14. CHAT EVENTS
**Endpoint:** `POST /chat-events`
**Trigger:** När spelare skriver i chatten
**Frekvens:** Realtid

### Data som skickas:
```json
{
  "server_id": 1,
  "player_name": "PlayerName",
  "player_uuid": "01882faa-7770-4c01-959f-d1f310b657c9",
  "player_id": 1,
  "message": "Hello team!",
  "channel": "GROUP" | "FACTION" | "GLOBAL",
  "timestamp": "2026-02-12T20:00:00.000Z"
}
```

---

## 15. EDITOR ACTIONS (GM Mode)
**Endpoint:** `POST /editor-actions`
**Trigger:** När Game Master utför actions
**Frekvens:** Realtid

### Data som skickas:
```json
{
  "server_id": 1,
  "player_name": "GameMaster",
  "player_uuid": "01882faa-7770-4c01-959f-d1f310b657c9",
  "player_id": 1,
  "action": "SPAWN_ENTITY",
  "hovered_entity_component_name": "Vehicle",
  "hovered_entity_component_owner_id": 123,
  "selected_entity_components_owners_ids": "[123, 456]",
  "selected_entity_components_names": "[\"Vehicle\", \"Supply\"]",
  "timestamp": "2026-02-12T20:00:00.000Z"
}
```

---

## 16. GM SESSIONS
**Endpoint:** `POST /gm-sessions`
**Trigger:** När GM går in/ut ur editor mode
**Frekvens:** Realtid

### Data som skickas:
```json
{
  "server_id": 1,
  "event_type": "GM_ENTER" | "GM_EXIT",
  "player_name": "GameMaster",
  "player_uuid": "01882faa-7770-4c01-959f-d1f310b657c9",
  "player_id": 1,
  "duration": 3600,
  "timestamp": "2026-02-12T20:00:00.000Z"
}
```

---

## 17. SERVER STATUS
**Endpoint:** `POST /server-status`
**Trigger:** Periodiskt
**Frekvens:** Var 2:a minut

### Data som skickas:
```json
{
  "server_id": 1,
  "server_name": "ArmaBattles Server #1",
  "map": "Everon",
  "players": 32,
  "max_players": 64,
  "ping": 45,
  "timestamp": "2026-02-12T20:00:00.000Z"
}
```

---

## 18. ANTICHEAT EVENTS (RAVEN AC)
**Endpoint:** `POST /anticheat-events`
**Trigger:** När anti-cheat upptäcker något misstänkt
**Frekvens:** Realtid

### Data som skickas:
```json
{
  "server_id": 1,
  "event_type": "ALERT" | "BAN" | "KICK" | "WARNING",
  "player_name": "SuspiciousPlayer",
  "player_id": 5,
  "is_admin": false,
  "reason": "Speed hack detected",
  "raw": "[RAVEN] Player exceeded max speed threshold",
  "timestamp": "2026-02-12T20:00:00.000Z"
}
```

---

## 19. ANTICHEAT STATS (RAVEN AC)
**Endpoint:** `POST /anticheat-stats`
**Trigger:** Periodiskt
**Frekvens:** Var 30:e sekund

### Data som skickas:
```json
{
  "server_id": 1,
  "active_players": 0,
  "online_players": 0,
  "registered_players": 5,
  "potential_cheaters": 0,
  "banned_players": "[]",
  "confirmed_cheaters": "[]",
  "potentials_list": "[]",
  "top_movement": "[{\"name\":\"Player\",\"score\":0.5}]",
  "top_collision": "[{\"name\":\"Player\",\"score\":0.3}]",
  "timestamp": "2026-02-12T20:00:00.000Z"
}
```

---

## 20. PLAYER REPORTS
**Endpoint:** `POST /player-reports`
**Trigger:** När spelare använder #report kommando i chatten
**Frekvens:** Realtid

### Data som skickas:
```json
{
  "server_id": 1,
  "reporter_name": "Reporter",
  "reporter_uuid": "01882faa-7770-4c01-959f-d1f310b657c9",
  "reporter_id": 1,
  "target_name": "ReportedPlayer",
  "reason": "Cheating suspected",
  "channel": "GROUP",
  "timestamp": "2026-02-12T20:00:00.000Z"
}
```

**Usage:** Spelare skriver `#report PlayerName reason here` i chatten

---

## SAMMANFATTNING

### API Headers
Alla requests skickar:
```
Authorization: Bearer 12|0UlksSJmjGuVyIsBrzWCNtDzQfJkExylzOHC6BL940fc26f3
Content-Type: application/json
```

### Event Frekvenser
- **Realtid:** Kills, Connections, Bases, Building, XP, Chat, GM, Reports
- **Buffrad (10s):** Damage Events (hög frekvens)
- **Periodisk (30s):** Anticheat Stats
- **Periodisk (2min):** Server Status
- **Vid disconnect:** Distance, Shooting (final log)

### Totalt antal endpoints: 20

### Data som alltid inkluderas:
- `server_id`: 1
- `timestamp`: ISO 8601 format
- `player_uuid`: Bohemia Interactive UUID
- `player_name`: In-game namn

### Privacy Note:
- Ingen IP-adresser skickas
- Inget geografisk data
- Endast in-game statistik och events
