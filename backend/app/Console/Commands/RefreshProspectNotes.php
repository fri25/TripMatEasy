<?php

namespace App\Console\Commands;

use App\Models\Partner;
use App\Services\Import\DataImporter;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

/**
 * Remplace, dans les descriptions déjà en base, l'ancienne mention de prospection
 * (« Fiche de prospection (source : …)… ») par DataImporter::PENDING_NOTE.
 *
 *   php artisan tripmateasy:refresh-prospect-notes            liste les fiches, sans rien changer
 *   php artisan tripmateasy:refresh-prospect-notes --apply    enregistre
 *
 * Le reste de la description n'est pas touché. Relancer la commande ne change plus rien.
 */
class RefreshProspectNotes extends Command
{
    private const OLD_NOTE = '/Fiche de prospection \(source : [^)]*\)\. Informations à confirmer lors de la visite\./u';

    protected $signature = 'tripmateasy:refresh-prospect-notes {--apply : enregistre les changements listés}';

    protected $description = "Remplace l'ancienne mention de prospection dans les descriptions des hôtels";

    public function handle(): int
    {
        $partners = Partner::with('city:id,name')->where('description', 'like', '%Fiche de prospection%')->orderBy('id')->get()
            ->each(fn (Partner $p) => $p->description = preg_replace(self::OLD_NOTE, DataImporter::PENDING_NOTE, $p->description))
            ->filter(fn (Partner $p) => $p->isDirty('description'));

        if ($partners->isEmpty()) {
            $this->line('Aucune fiche à modifier.');

            return self::SUCCESS;
        }

        $this->table(['Id', 'Hôtel', 'Ville', 'Nouvelle description'], $partners->map(fn (Partner $p) => [
            $p->id, $p->name, $p->city?->name, str_replace("\n", ' ', $p->description),
        ])->all());

        if (! $this->option('apply')) {
            $this->line("{$partners->count()} fiche(s) à modifier. Rien n'a été enregistré : relancez avec --apply.");

            return self::SUCCESS;
        }

        DB::transaction(fn () => $partners->each->save());
        $this->info("{$partners->count()} fiche(s) modifiée(s).");

        return self::SUCCESS;
    }
}
