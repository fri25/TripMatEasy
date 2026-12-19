<?php

/*
 * Processus enfant de LastRoomRaceTest : attend l'heure de départ commune, puis envoie
 * POST /api/v1/bookings dans sa propre instance de l'application (sa propre connexion
 * PostgreSQL). Affiche le code HTTP obtenu.
 *
 * php reserve_room.php <jeton> <room_type_id> <check_in> <check_out> <départ (microtime)>
 */

use Illuminate\Contracts\Http\Kernel;
use Illuminate\Http\Request;

require __DIR__.'/../../vendor/autoload.php';
$app = require __DIR__.'/../../bootstrap/app.php';
$kernel = $app->make(Kernel::class);

[, $token, $roomTypeId, $checkIn, $checkOut, $startAt] = $argv;

$request = Request::create('/api/v1/bookings', 'POST', server: [
    'HTTP_AUTHORIZATION' => "Bearer {$token}",
    'HTTP_ACCEPT' => 'application/json',
    'CONTENT_TYPE' => 'application/json',
], content: json_encode(['room_type_id' => (int) $roomTypeId, 'check_in' => $checkIn, 'check_out' => $checkOut]));

while (microtime(true) < (float) $startAt) {
    usleep(100);
}

$response = $kernel->handle($request);
echo $response->getStatusCode();
$kernel->terminate($request, $response);
