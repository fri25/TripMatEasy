<?php

namespace Tests\Feature;

use App\Models\Booking;
use App\Models\RoomType;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\DatabaseMigrations;
use Illuminate\Support\Facades\DB;
use PHPUnit\Framework\Attributes\Group;
use Tests\TestCase;

/**
 * Tâche 4 : plusieurs clients réservent la dernière chambre AU MÊME MOMENT.
 *
 * Vrais processus PHP en parallèle, chacun avec sa connexion : seul PostgreSQL (verrou de
 * ligne FOR UPDATE) peut le montrer, SQLite ignore les verrous de ligne. Ignoré sinon.
 *
 *   docker run -d --name tme-pg-test -p 55432:5432 -e POSTGRES_PASSWORD=test postgres:17-alpine
 *   DB_CONNECTION=pgsql DB_HOST=127.0.0.1 DB_PORT=55432 DB_DATABASE=postgres DB_USERNAME=postgres \
 *     DB_PASSWORD=test php artisan test --group=postgres
 */
#[Group('postgres')]
class LastRoomRaceTest extends TestCase
{
    use DatabaseMigrations;

    protected function setUp(): void
    {
        parent::setUp();
        if (DB::getDriverName() !== 'pgsql') {
            $this->markTestSkipped('Nécessite PostgreSQL (voir l\'en-tête du fichier).');
        }
        $this->seed(DatabaseSeeder::class);
    }

    public function test_eight_simultaneous_clients_for_the_last_room_get_exactly_one_booking(): void
    {
        $codes = $this->race(clients: 8, rooms: 1);

        $this->assertSame(1, $codes['201'] ?? 0, 'une seule réservation : '.json_encode($codes));
        $this->assertSame(7, $codes['422'] ?? 0, 'les autres sont refusés proprement : '.json_encode($codes));
        $this->assertSame(1, Booking::holdingRooms()->count());
    }

    public function test_ten_simultaneous_clients_for_three_rooms_get_exactly_three_bookings(): void
    {
        $codes = $this->race(clients: 10, rooms: 3);

        $this->assertSame(3, $codes['201'] ?? 0, json_encode($codes));
        $this->assertSame(7, $codes['422'] ?? 0, json_encode($codes));
        $this->assertSame(3, Booking::holdingRooms()->count());
    }

    /** @return array<string, int> nombre de réponses par code HTTP */
    private function race(int $clients, int $rooms): array
    {
        $room = RoomType::where('name', 'Chambre climatisée')->firstOrFail();
        $room->update(['quantity' => $rooms]);
        [$in, $out] = [today()->addDays(3)->toDateString(), today()->addDays(5)->toDateString()];

        $php = [PHP_BINARY];
        if (! $this->childHasPgsql()) {
            $php = [PHP_BINARY, '-d', 'extension=pdo_pgsql'];
        }

        $startAt = microtime(true) + 4; // le temps que chaque processus démarre l'application
        $processes = [];
        for ($i = 0; $i < $clients; $i++) {
            $user = User::create(['phone' => '+2299700000'.str_pad((string) $i, 2, '0', STR_PAD_LEFT), 'name' => "Client {$i}"]);
            $token = $user->createToken('race')->plainTextToken;
            $cmd = [...$php, base_path('tests/Support/reserve_room.php'), $token, (string) $room->id, $in, $out, (string) $startAt];
            $processes[] = proc_open($cmd, [1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $pipes, base_path());
            $outputs[] = $pipes;
        }

        $codes = [];
        foreach ($processes as $i => $process) {
            $stdout = trim(stream_get_contents($outputs[$i][1]));
            $stderr = trim(stream_get_contents($outputs[$i][2]));
            proc_close($process);
            $code = preg_match('/(\d{3})$/', $stdout, $m) ? $m[1] : "erreur: {$stdout} {$stderr}";
            $codes[$code] = ($codes[$code] ?? 0) + 1;
        }

        return $codes;
    }

    private function childHasPgsql(): bool
    {
        return trim((string) shell_exec(escapeshellarg(PHP_BINARY).' -r "echo extension_loaded(\'pdo_pgsql\') ? 1 : 0;"')) === '1';
    }
}
