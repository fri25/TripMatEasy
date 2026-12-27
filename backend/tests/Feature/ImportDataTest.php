<?php

namespace Tests\Feature;

use App\Enums\PartnerStatus;
use App\Enums\PartnerType;
use App\Enums\PaymentMethod;
use App\Enums\PayoutStatus;
use App\Enums\UserRole;
use App\Models\City;
use App\Models\Partner;
use App\Models\Payment;
use App\Models\Payout;
use App\Models\User;
use App\Services\Import\DataImporter;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

/**
 * Tâche 1 : le déploiement ne touche plus aux données, l'import manuel est idempotent.
 */
class ImportDataTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('public');
    }

    public function test_the_deployment_only_runs_migrations(): void
    {
        $compose = base_path('../docker-compose.yml');
        if (! is_file($compose)) {
            $this->markTestSkipped('docker-compose.yml absent (image Docker)');
        }
        preg_match('/^  migrate:\n(.*?)(?=^  \S|\z)/ms', file_get_contents($compose), $m);
        $service = preg_replace('/^\s*#.*$/m', '', $m[1] ?? '');

        $this->assertStringContainsString('php artisan migrate --force', $service);
        foreach (['db:seed', 'migrate:fresh', 'db:wipe', 'truncate', '--seed'] as $forbidden) {
            $this->assertStringNotContainsString($forbidden, $service);
        }
    }

    public function test_two_imports_in_a_row_change_nothing(): void
    {
        $this->artisan('tripmateasy:import-data')->assertSuccessful();
        $first = $this->snapshot();

        $this->travel(2)->days();
        $this->artisan('tripmateasy:import-data')->assertSuccessful();

        $this->assertSame($first, $this->snapshot());
        $this->assertSame(21, Partner::count());
    }

    public function test_an_import_never_overwrites_what_admins_and_partners_changed(): void
    {
        $this->artisan('tripmateasy:import-data')->assertSuccessful();

        $owner = User::create(['phone' => '+2290196000001', 'name' => 'Vrai gérant', 'role' => UserRole::Partner]);
        $hotel = Partner::where('slug', 'hotel-baobab-tanguieta')->firstOrFail();
        $hotel->forceFill([
            'owner_id' => $owner->id, 'payout_phone' => '+2290196000001', 'payout_method' => PaymentMethod::MoovMoney,
            'name' => 'Baobab Hôtel', 'phone' => '+2290196000002', 'whatsapp' => '+2290196000002',
            'status' => PartnerStatus::Suspended,
        ])->save();
        $hotel->photos()->delete();
        City::where('slug', 'cobly')->update(['is_active' => false]);
        $before = $this->snapshot();

        $this->artisan('tripmateasy:import-data')->assertSuccessful();

        $this->assertSame($before, $this->snapshot());
        $this->assertSame('+2290196000001', $hotel->fresh()->payout_phone);
    }

    public function test_a_dry_run_records_nothing(): void
    {
        $this->artisan('tripmateasy:import-data --dry-run')
            ->expectsOutputToContain('Simulation')
            ->assertSuccessful();

        $this->assertSame(0, Partner::count());
        $this->assertSame(0, City::count());
        Storage::disk('public')->assertMissing('illustrations/room-1.jpg');
    }

    public function test_old_prospection_notes_are_listed_then_replaced_on_demand(): void
    {
        $this->artisan('tripmateasy:import-data')->assertSuccessful();
        $this->assertTrue(City::where('slug', 'ouidah')->firstOrFail()->is_active);
        $new = "Hôtel au sud de Natitingou.\n\n".DataImporter::PENDING_NOTE;
        $kaba = Partner::where('slug', 'hotel-kaba-natitingou')->firstOrFail();
        $this->assertSame($new, $kaba->description);

        $old = "Hôtel au sud de Natitingou.\n\nFiche de prospection (source : Google Maps). Informations à confirmer lors de la visite.";
        $kaba->update(['description' => $old]);

        $this->artisan('tripmateasy:refresh-prospect-notes')->expectsOutputToContain("Rien n'a été enregistré")->assertSuccessful();
        $this->assertSame($old, $kaba->fresh()->description);

        $this->artisan('tripmateasy:refresh-prospect-notes --apply')->assertSuccessful();
        $this->assertSame($new, $kaba->fresh()->description);
        $this->artisan('tripmateasy:refresh-prospect-notes')->expectsOutputToContain('Aucune fiche à modifier')->assertSuccessful();
    }

    public function test_it_imports_establishments_from_a_csv_and_is_replayable(): void
    {
        $csv = $this->csv([
            'nom;type;ville;adresse;telephone;latitude;longitude',
            'EXEMPLE Hôtel à remplacer;hebergement;Ouidah;x;;;',
            'Hôtel de la Plage;hebergement;Ouidah;Route des pêches;01 97 00 00 01;6,3410;2,0900',
            'Maquis Chez Tanti;restauration;Ouidah;Marché;;6.3650;2.0850',
        ]);

        $this->artisan('tripmateasy:import-data', ['fichier' => $csv])->assertSuccessful();

        $ouidah = City::where('slug', 'ouidah')->firstOrFail();
        $this->assertTrue($ouidah->is_active);
        $hotel = Partner::where('slug', 'hotel-de-la-plage-ouidah')->firstOrFail();
        $this->assertSame(PartnerType::Hotel, $hotel->type);
        $this->assertSame(PartnerStatus::Prospect, $hotel->status, 'prospect : publiée par un admin seulement, après accord');
        $this->assertSame('+2290197000001', $hotel->phone);
        $this->assertEqualsWithDelta(6.341, (float) $hotel->latitude, 0.0001);
        $this->assertSame(PartnerType::Restaurant, Partner::where('slug', 'maquis-chez-tanti-ouidah')->value('type'));
        $this->assertFalse(Partner::where('name', 'like', 'EXEMPLE%')->exists());

        $before = $this->snapshot();
        $this->artisan('tripmateasy:import-data', ['fichier' => $csv])->assertSuccessful();
        $this->assertSame($before, $this->snapshot());
    }

    public function test_a_csv_only_fills_empty_fields_of_an_existing_establishment(): void
    {
        $this->artisan('tripmateasy:import-data', ['fichier' => $this->csv([
            'nom;type;ville;adresse',
            'Auberge Vodun;hebergement;Ouidah;Adresse saisie par le partenaire',
        ])])->assertSuccessful();

        $this->artisan('tripmateasy:import-data', ['fichier' => $this->csv([
            'nom;type;ville;adresse;latitude;longitude',
            'Auberge Vodun;hebergement;Ouidah;Autre adresse;6.36;2.08',
        ])])->expectsOutputToContain('latitude, longitude')->assertSuccessful();

        $auberge = Partner::where('slug', 'auberge-vodun-ouidah')->firstOrFail();
        $this->assertSame('Adresse saisie par le partenaire', $auberge->address);
        $this->assertEqualsWithDelta(6.36, (float) $auberge->latitude, 0.0001);
    }

    public function test_a_csv_with_one_bad_line_records_nothing(): void
    {
        $this->artisan('tripmateasy:import-data', ['fichier' => $this->csv([
            'nom;type;ville;telephone;latitude;longitude',
            'Hôtel correct;hebergement;Ouidah;;;',
            'Hôtel faux;piscine;Ouidah;123;abc;2.08',
        ])])->expectsOutputToContain('RIEN')->assertFailed();

        $this->assertSame(0, Partner::count());
        $this->assertFalse(City::where('slug', 'ouidah')->exists());
    }

    public function test_the_demo_seeder_refuses_to_run_in_production(): void
    {
        $this->app['env'] = 'production';

        $this->expectExceptionMessage('refusé hors local/testing');
        $this->app->make(DatabaseSeeder::class)->run();
    }

    public function test_the_repair_command_restores_owner_and_payout_number(): void
    {
        $this->artisan('tripmateasy:import-data')->assertSuccessful();
        $hotel = Partner::where('slug', 'hotel-baobab-tanguieta')->firstOrFail();
        $orphan = User::create(['phone' => '+2290196000001', 'name' => 'Gérant Baobab', 'role' => UserRole::Partner]);
        $payout = $this->blockedPayout($hotel);
        City::where('slug', 'cobly')->update(['is_active' => true]);

        $this->artisan('tripmateasy:repair-prospects')
            ->expectsOutputToContain('PROVISOIRE')
            ->expectsOutputToContain('Gérant Baobab')
            ->expectsOutputToContain($payout->idempotency_key)
            ->assertSuccessful();

        $file = $this->csv([
            'slug;proprietaire_nom;proprietaire_telephone;payout_phone;payout_method;statut',
            'hotel-baobab-tanguieta;;+2290196000001;0196000001;moov;active',
        ]);

        $this->artisan('tripmateasy:repair-prospects', ['--file' => $file, '--fermer-villes' => 'cobly', '--dry-run' => true])
            ->expectsOutputToContain('(vide) → +2290196000001')
            ->expectsOutputToContain('Simulation')
            ->assertSuccessful();
        $this->assertSame('', $hotel->fresh()->payout_phone);
        $this->assertTrue(City::where('slug', 'cobly')->value('is_active'));

        $this->artisan('tripmateasy:repair-prospects', ['--file' => $file, '--fermer-villes' => 'cobly'])->assertSuccessful();

        $hotel->refresh();
        $this->assertSame($orphan->id, $hotel->owner_id);
        $this->assertSame('+2290196000001', $hotel->payout_phone);
        $this->assertSame(PaymentMethod::MoovMoney, $hotel->payout_method);
        $this->assertSame('+2290196000001', $payout->fresh()->payout_phone);
        $this->assertSame(PayoutStatus::Failed, $payout->fresh()->status, 'relance manuelle depuis l\'admin');
        $this->assertFalse(City::where('slug', 'cobly')->value('is_active'));

        // Relancer la même correction ne change plus rien
        $this->artisan('tripmateasy:repair-prospects', ['--file' => $file])->expectsOutputToContain("Aucun changement")->assertSuccessful();
    }

    public function test_the_repair_command_rejects_a_bad_file_without_saving_anything(): void
    {
        $this->artisan('tripmateasy:import-data')->assertSuccessful();

        $this->artisan('tripmateasy:repair-prospects', ['--file' => $this->csv([
            'slug;payout_phone',
            'hotel-baobab-tanguieta;+2290196000001',
            'fiche-inconnue;+2290196000002',
        ])])->expectsOutputToContain('introuvable')->assertFailed();

        $this->assertSame('', Partner::where('slug', 'hotel-baobab-tanguieta')->value('payout_phone'));
    }

    public function test_the_export_lists_the_prospects_to_complete(): void
    {
        $this->artisan('tripmateasy:import-data')->assertSuccessful();

        $this->artisan('tripmateasy:repair-prospects --export')
            ->expectsOutputToContain('slug;nom;proprietaire_nom')
            ->expectsOutputToContain('hotel-baobab-tanguieta;"Hotel Baobab"')
            ->assertSuccessful();
    }

    /** Contenu de toutes les tables métier, pour vérifier qu'un import ne change rien. */
    private function snapshot(): array
    {
        $tables = collect(Schema::getTableListing())
            ->map(fn ($t) => str_contains($t, '.') ? substr($t, strrpos($t, '.') + 1) : $t)
            ->reject(fn ($t) => in_array($t, ['migrations', 'cache', 'cache_locks', 'jobs', 'job_batches', 'failed_jobs', 'sessions'], true));

        return $tables->mapWithKeys(fn ($t) => [$t => DB::table($t)->get()->map(fn ($r) => (array) $r)->sortBy(fn ($r) => json_encode($r))->values()->all()])->all();
    }

    private function csv(array $lines): string
    {
        $path = tempnam(sys_get_temp_dir(), 'csv');
        file_put_contents($path, implode("\n", $lines)."\n");

        return $path;
    }

    private function blockedPayout(Partner $partner): Payout
    {
        $payment = Payment::forceCreate([
            'reference' => 'PAY-TEST-1', 'payable_type' => 'booking', 'payable_id' => 1, 'amount' => 10000,
            'method' => PaymentMethod::MtnMomo, 'status' => 'approved',
        ]);

        return Payout::create([
            'payment_id' => $payment->id, 'partner_id' => $partner->id,
            'gross_amount' => 10000, 'commission_rate' => 10, 'commission_amount' => 1000, 'net_amount' => 9000,
            'payout_phone' => '', 'payout_method' => PaymentMethod::MtnMomo,
            'idempotency_key' => 'pay1-Booking1', 'status' => PayoutStatus::Failed,
        ]);
    }
}
