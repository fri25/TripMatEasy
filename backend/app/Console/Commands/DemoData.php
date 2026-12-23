<?php

namespace App\Console\Commands;

use Database\Seeders\OuidahDemoSeeder;
use Illuminate\Console\Command;

/**
 * Remplit la base LOCALE avec la démo Tripizi (Ouidah, Vodun Days) : données fictives et
 * photos libres de droits. Refuse de tourner en production. Relançable sans doublons.
 */
class DemoData extends Command
{
    protected $signature = 'tripizi:demo';

    protected $description = 'Données fictives de démo à Ouidah (local seulement, jamais en production)';

    public function handle(): int
    {
        if ($this->laravel->environment('production')) {
            $this->error('Refusé : la démo ne s\'installe jamais en production.');

            return self::FAILURE;
        }

        $this->call('db:seed', ['--class' => OuidahDemoSeeder::class, '--force' => true]);
        $this->info('Démo installée. Pensez à « php artisan storage:link » pour afficher les photos.');

        return self::SUCCESS;
    }
}
