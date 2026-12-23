<?php

namespace App\Console\Commands;

use App\Services\Import\DataImporter;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Throwable;

/**
 * Import manuel des données réelles. Jamais lancé au déploiement.
 *
 *   php artisan tripmateasy:import-data --dry-run          réglages, villes, hôtels de l'Atacora
 *   php artisan tripmateasy:import-data ouidah.csv --dry-run
 *
 * Tout ou rien : à la moindre ligne en erreur, rien n'est enregistré.
 */
class ImportData extends Command
{
    protected $signature = 'tripmateasy:import-data
        {fichier? : CSV d\'établissements (nom;type;ville;adresse;telephone;latitude;longitude)}
        {--dry-run : affiche ce qui changerait, sans rien enregistrer}';

    protected $description = 'Importe les données réelles (crée ce qui manque, ne modifie jamais l\'existant)';

    public function handle(DataImporter $importer): int
    {
        $file = $this->argument('fichier');
        $dryRun = (bool) $this->option('dry-run');

        if ($file !== null && ! is_file($file)) {
            $this->error("Fichier introuvable : {$file}");

            return self::FAILURE;
        }

        DB::beginTransaction();
        try {
            $report = $file !== null ? $importer->csv($file, $dryRun) : $importer->baseline($dryRun);
        } catch (Throwable $e) {
            DB::rollBack();
            throw $e;
        }

        $errors = collect($report)->where('action', 'erreur')->count();
        $errors || $dryRun ? DB::rollBack() : DB::commit();

        $changes = collect($report)->where('action', '!=', 'inchangé');
        if ($changes->isNotEmpty()) {
            $this->table(['Action', 'Élément', 'Détail'], $changes->map(fn ($r) => array_values($r))->all());
        }

        $counts = collect($report)->countBy('action')->map(fn ($n, $action) => "{$n} {$action}")->implode(', ');
        $this->line($counts !== '' ? "Bilan : {$counts}." : 'Bilan : rien à faire.');

        if ($errors) {
            $this->error("{$errors} ligne(s) en erreur : RIEN n'a été enregistré. Corrigez le fichier puis relancez.");

            return self::FAILURE;
        }

        $dryRun
            ? $this->warn('Simulation (--dry-run) : rien n\'a été enregistré.')
            : $this->info('Import terminé.');

        return self::SUCCESS;
    }
}
