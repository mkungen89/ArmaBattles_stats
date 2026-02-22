# TODO - ArmaBattles Stats Integration

Senast uppdaterad: 2026-02-04

## Klart (Server-sidan)

- [x] Arma Reforger Server körs med moddar
- [x] RJS Logger mod (6572332E971992EF) - loggar kills med vapeninfo
- [x] ReforgerJS Support mod (685448E58B08F021) - loggar fordon, distans, granater, skott
- [x] Game Master Enhanced mod (5964E0B3BB7410CE) - för testning
- [x] RJSSupportParser plugin skapad (`/plugins/RJSSupportParser.js`)
- [x] APISync plugin uppdaterad med alla nya events
- [x] Config uppdaterad (`config.json`)
- [x] Stats collector körs och parsar events

## Att göra (Laravel-sidan)

### 1. Lägg till nya routes i `routes/api.php`
```php
Route::post('/player-distance', [GameEventController::class, 'playerDistance']);
Route::post('/player-grenades', [GameEventController::class, 'playerGrenades']);
Route::post('/player-shooting', [GameEventController::class, 'playerShooting']);
Route::post('/player-healing', [GameEventController::class, 'playerHealing']);
Route::post('/vehicle-events', [GameEventController::class, 'vehicleEvents']);
Route::post('/supply-deliveries', [GameEventController::class, 'supplyDeliveries']);
```

### 2. Kör migration
Skapa migration med dessa tabeller:
- `player_distance` - körsträcka, gångdistans, fordonsanvändning
- `player_grenades` - kastade granater
- `player_shooting` - skott avfyrade per vapen
- `player_healing` - healing events
- `vehicle_events` - fordonsförstörelse
- `supply_deliveries` - leveranser

Uppdatera `player_kills` med nya kolumner:
- `killer_in_vehicle` (boolean)
- `killer_vehicle` (string)
- `killer_vehicle_prefab` (string)
- `killer_position` (json)
- `victim_position` (json)
- `ai_type` (string)
- `killer_role` (string)
- `killer_platform` (string)
- `damage_type` (string)

### 3. Skapa Models
- `PlayerDistance`
- `PlayerGrenade`
- `PlayerShooting`
- `PlayerHealing`
- `VehicleEvent`
- `SupplyDelivery`

### 4. Lägg till Controller-metoder i `GameEventController`
- `playerDistance()`
- `playerGrenades()`
- `playerShooting()`
- `playerHealing()`
- `vehicleEvents()`
- `supplyDeliveries()`

## Att testa

- [ ] Healing - kräver riktig skada, testa i Conflict-mission
- [ ] Fordonsvapen (kulspruta på Humvee, BTR, etc.)
- [ ] Fordonsförstörelse
- [ ] Supply deliveries (kräver Conflict-mission)
- [ ] Base captures (kräver Conflict-mission)

## Data som loggas (bekräftat)

| Data | Källa | Endpoint |
|------|-------|----------|
| Kills med vapen | ReforgerJS Support | `/player-kills` |
| Roadkill med fordonsnamn | ReforgerJS Support | `/player-kills` |
| Körsträcka per fordon | ReforgerJS Support | `/player-distance` |
| Gångdistans | ReforgerJS Support | `/player-distance` |
| Granater kastade | ReforgerJS Support | `/player-grenades` |
| Skott avfyrade | ReforgerJS Support | `/player-shooting` |
| Damage events | RJS Logger | (ej API än) |
| Chat messages | RJS Logger | (ej API än) |

## Vapentyper som testats

- WT_RIFLE: M16A2, AK-74, AKS-74U
- WT_HANDGUN: M9
- WT_MACHINEGUN: M249 SAW, RPK-74, PKM, M60
- WT_SNIPERRIFLE: M21 SWS, SVD
- WT_ROCKETLAUNCHER: M72A3 LAW, RPG-22, RPG-7V1
- WT_FRAGGRENADE: Grenade
- Roadkill: M151A2, M923A1_arsenal

## Server-info

- **Direct Join Code:** 0958993933
- **Scenario:** Game Master - Everon (för testning)
- **Admin Password:** AOsn6eXUiU

## Filer att referera

Full Laravel-kod (migration, controller, models) finns i konversationen från 2026-02-04.
Se även: `/home/steam/armabattles-stats/CLAUDE.md` för arkitekturöversikt.
