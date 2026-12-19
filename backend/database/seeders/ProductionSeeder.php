<?php

namespace Database\Seeders;

use App\Services\Import\DataImporter;
use Illuminate\Database\Seeder;

/**
 * Données réelles de production, sans aucun compte ni établissement de démonstration.
 * Gardé pour compatibilité : préférer php artisan tripmateasy:import-data [--dry-run].
 *
 * N'est plus lancé au déploiement. Ne crée que ce qui manque et ne modifie jamais une
 * fiche, une ville ou un compte existants (voir DataImporter).
 */
class ProductionSeeder extends Seeder
{
    public function run(): void
    {
        app(DataImporter::class)->baseline();
    }
}
