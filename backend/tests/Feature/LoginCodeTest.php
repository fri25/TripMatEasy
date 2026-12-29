<?php

namespace Tests\Feature;

use App\Models\NotificationLog;
use App\Services\Notifications\Channels\LogChannel;
use App\Services\Notifications\Channels\MessageChannel;
use App\Services\Notifications\Message;
use App\Services\Notifications\NotificationService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use RuntimeException;
use Tests\TestCase;

/** Code de connexion : jamais annoncé s'il n'est pas parti, et pas bloqué pour toute une salle. */
class LoginCodeTest extends TestCase
{
    use RefreshDatabase;

    public function test_a_failed_sms_is_not_announced_as_sent(): void
    {
        $broken = new class implements MessageChannel
        {
            public function send(string $to, Message $message): ?string
            {
                throw new RuntimeException('Fournisseur SMS indisponible');
            }
        };
        $this->app->instance(NotificationService::class, new NotificationService(new LogChannel('WhatsApp'), $broken));

        $this->postJson('/api/v1/auth/otp', ['phone' => '+2290191112233'])
            ->assertStatus(503)
            ->assertJson(['message' => 'Le code n\'a pas pu être envoyé. Réessayez dans un instant.']);
        $this->assertSame(['failed'], NotificationLog::pluck('status')->all());
    }

    public function test_people_sharing_an_address_can_all_ask_for_a_code(): void
    {
        foreach (range(10, 34) as $n) {
            $this->postJson('/api/v1/auth/otp', ['phone' => "+22901911122{$n}"])->assertOk();
        }
    }

    public function test_one_number_cannot_ask_for_codes_endlessly(): void
    {
        foreach (range(1, 3) as $try) {
            $this->postJson('/api/v1/auth/otp', ['phone' => '+2290191112233'])->assertOk();
        }
        $this->postJson('/api/v1/auth/otp', ['phone' => '+2290191112233'])->assertTooManyRequests();
    }
}
