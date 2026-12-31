<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Artisan;

/**
 * Ouidah et ses 13 adresses (etablissements_ouidah.csv), créées au déploiement : l'hébergement
 * EFLEX ne donne pas de terminal pour lancer « tripmateasy:import-data » à la main.
 *
 * Production seulement : les tests et la démo locale ont leurs propres données.
 * L'import crée ce qui manque et ne modifie pas ce qui a été saisi. Les 13 adresses restent
 * invisibles (« prospect ») jusqu'à leur activation dans l'admin.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! app()->environment('production')) {
            return;
        }

        $code = Artisan::call('tripmateasy:import-data', ['fichier' => base_path('etablissements_ouidah.csv')]);

        // Échec visible dans les journaux du déploiement, et nouvel essai au déploiement suivant
        if ($code !== 0) {
            throw new RuntimeException("Import de Ouidah refusé, rien n'a été enregistré :\n".Artisan::output());
        }
    }

    /** Rien à défaire : ces fiches ont pu être complétées ou activées depuis. */
    public function down(): void {}
};
