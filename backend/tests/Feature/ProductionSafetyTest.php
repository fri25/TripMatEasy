<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Route;
use RuntimeException;
use Tests\TestCase;

/** Ce que le site en ligne ne doit jamais montrer. */
class ProductionSafetyTest extends TestCase
{
    use RefreshDatabase;

    public function test_errors_never_expose_technical_details(): void
    {
        config(['app.debug' => false]);
        Route::get('/api/v1/panne', fn () => throw new RuntimeException('mot de passe secret'));

        $crash = $this->getJson('/api/v1/panne')->assertStatus(500);
        $this->assertSame(['message' => 'Server Error'], $crash->json());

        $missing = $this->getJson('/api/v1/cities/ville-inconnue/zones')->assertNotFound();
        $this->assertSame(['message'], array_keys($missing->json()));
    }

    public function test_responses_carry_security_headers(): void
    {
        foreach ([$this->getJson('/api/v1/cities')->assertOk(), $this->get('/p/vendeur/1')] as $response) {
            $response->assertHeader('X-Content-Type-Options', 'nosniff')
                ->assertHeader('X-Frame-Options', 'DENY')
                ->assertHeader('Strict-Transport-Security', 'max-age=31536000');
        }
    }

    /** Le .env de production peut venir de .env.example (local, debug) : docker-compose doit l'emporter. */
    public function test_docker_compose_forces_production_mode(): void
    {
        $file = base_path('../docker-compose.yml');
        if (! is_file($file)) {
            $this->markTestSkipped('docker-compose.yml absent (tests lancés dans l\'image Docker).');
        }
        $common = strstr(strstr(file_get_contents($file), 'x-api: &api'), 'x-backup:', true); // api, migrate, worker, scheduler

        $this->assertStringContainsString("\n    APP_ENV: production\n", str_replace("\r", '', $common));
        $this->assertStringContainsString("\n    APP_DEBUG: \"false\"\n", str_replace("\r", '', $common));
    }
}
