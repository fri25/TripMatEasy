<?php

namespace Database\Seeders;

use App\Enums\PartnerStatus;
use App\Enums\UserRole;
use App\Models\Amenity;
use App\Models\City;
use App\Models\Partner;
use App\Models\Setting;
use App\Models\User;
use Illuminate\Database\Seeder;

/**
 * Données réelles de production, sans aucun compte ni établissement de démonstration :
 * réglages, villes de l'Atacora (toutes ouvertes), équipements, hôtels de la prospection
 * publiés (sans badge « vérifié sur place ») et, si ADMIN_PHONE est défini, le compte admin.
 *
 * Rejouable sans risque : rien n'est dupliqué, aucune fiche validée n'est modifiée.
 *
 * php artisan db:seed --class=ProductionSeeder --force
 */
class ProductionSeeder extends Seeder
{
    public function run(): void
    {
        if (Setting::get('commission_rate') === null) {
            Setting::put('commission_rate', config('platform.commission.default_rate'));
        }

        foreach (['Tanguiéta', 'Natitingou', 'Boukoumbé', 'Matéri', 'Toucountouna'] as $name) {
            City::firstOrCreate(['slug' => str($name)->slug()], ['name' => $name, 'is_active' => true]);
        }

        foreach ([
            'air_conditioning' => 'Climatisation', 'generator' => 'Groupe électrogène',
            'wifi' => 'Wi-Fi', 'parking' => 'Parking',
        ] as $code => $label) {
            Amenity::firstOrCreate(['code' => $code], ['label' => $label]);
        }

        if ($phone = config('platform.admin.phone')) {
            User::updateOrCreate(['phone' => $phone], [
                'name' => config('platform.admin.name'),
                'role' => UserRole::Admin,
                'is_active' => true,
            ]);
        }

        $this->call(AtacoraProspectsSeeder::class);

        // Les villes ajoutées par la prospection sont ouvertes elles aussi.
        City::where('is_active', false)->update(['is_active' => true]);

        // Publie les fiches de prospection encore en attente (jamais celles suspendues par un admin).
        Partner::whereHas('owner', fn ($q) => $q->where('phone', '+22990000099'))
            ->where('status', PartnerStatus::Pending)
            ->update(['status' => PartnerStatus::Active]);
    }
}
