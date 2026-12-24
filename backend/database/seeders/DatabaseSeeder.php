<?php

namespace Database\Seeders;

use App\Enums\PartnerStatus;
use App\Enums\PartnerType;
use App\Enums\PaymentMethod;
use App\Enums\StructureType;
use App\Enums\UserRole;
use App\Models\Amenity;
use App\Models\City;
use App\Models\Partner;
use App\Models\Setting;
use App\Models\Structure;
use App\Models\User;
use Illuminate\Database\Seeder;

/**
 * Données de démonstration (Tanguiéta). Les noms d'établissements sont fictifs :
 * les vrais partenaires viendront du recensement terrain (phase 1).
 */
class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        // Comptes et fiches fictifs : jamais hors du poste de développement ni des tests.
        if (! app()->environment('local', 'testing')) {
            throw new \RuntimeException('DatabaseSeeder (démo) refusé hors local/testing. En production : php artisan tripmateasy:import-data');
        }

        Setting::put('commission_rate', config('platform.commission.default_rate'));

        foreach (['Tanguiéta' => true, 'Natitingou' => false, 'Boukoumbé' => false, 'Matéri' => false, 'Toucountouna' => false] as $name => $active) {
            City::updateOrCreate(['slug' => str($name)->slug()], ['name' => $name, 'is_active' => $active]);
        }
        $tanguieta = City::where('slug', 'tanguieta')->first();

        $amenities = collect([
            'air_conditioning' => 'Climatisation', 'generator' => 'Groupe électrogène',
            'wifi' => 'Wi-Fi', 'parking' => 'Parking',
        ])->map(fn ($label, $code) => Amenity::updateOrCreate(['code' => $code], ['label' => $label]));

        User::updateOrCreate(['phone' => '+2290190000000'], ['name' => 'Admin plateforme', 'role' => UserRole::Admin, 'email' => 'admin@example.test', 'password' => 'password']);
        User::updateOrCreate(['phone' => '+2290190000001'], ['name' => 'Agent démo', 'role' => UserRole::Agent, 'job_title' => 'Inspecteur']);

        $structure = Structure::firstOrCreate(['name' => 'Ministère démo'], ['type' => StructureType::Ministere, 'acronym' => 'MD']);
        User::updateOrCreate(['phone' => '+2290190000002'], ['name' => 'Gestionnaire démo', 'role' => UserRole::StructureManager, 'structure_id' => $structure->id]);

        $owner = User::updateOrCreate(['phone' => '+2290190000003'], ['name' => 'Partenaire démo', 'role' => UserRole::Partner]);

        $hotel = $this->partner($owner, $tanguieta, PartnerType::Hotel, 'Hôtel démo Pendjari');
        $hotel->amenities()->sync($amenities->pluck('id'));
        $hotel->roomTypes()->firstOrCreate(['name' => 'Chambre climatisée'], ['description' => 'Lit double · salle d\'eau privée', 'capacity' => 2, 'quantity' => 8, 'price_per_night' => 15000]);
        $hotel->roomTypes()->firstOrCreate(['name' => 'Chambre ventilée'], ['description' => 'Lit simple · salle d\'eau privée', 'capacity' => 1, 'quantity' => 6, 'price_per_night' => 8000]);
        $hotel->menuItems()->firstOrCreate(['name' => 'Petit-déjeuner complet'], ['price' => 2000, 'meal_plan' => 'breakfast']);

        $maquis = $this->partner($owner, $tanguieta, PartnerType::Maquis, 'Maquis démo', delivers: true);
        $plats = $maquis->menuCategories()->firstOrCreate(['name' => 'Plats'], ['position' => 1]);
        $maquis->menuCategories()->firstOrCreate(['name' => 'Boissons'], ['position' => 2]);
        $maquis->menuCategories()->firstOrCreate(['name' => 'Petit-déjeuner'], ['position' => 3]);
        foreach (['Igname pilée sauce arachide' => 2500, 'Riz sauce tomate poulet' => 3000, 'Pâte de maïs sauce légumes' => 1500] as $name => $price) {
            $maquis->menuItems()->firstOrCreate(['name' => $name], ['menu_category_id' => $plats->id, 'price' => $price]);
        }

        // Activité fictive pour les tableaux de bord, en local seulement
        if (app()->environment('local') && ! app()->runningUnitTests()) {
            $this->call(DemoActivitySeeder::class);
        }
    }

    private function partner(User $owner, City $city, PartnerType $type, string $name, bool $delivers = false): Partner
    {
        $partner = Partner::firstOrNew(['slug' => str($name)->slug()]);
        $partner->fill([
            'owner_id' => $owner->id, 'city_id' => $city->id, 'type' => $type, 'name' => $name,
            'district' => 'Centre', 'phone' => $owner->phone, 'whatsapp' => $owner->phone,
            'payout_phone' => $owner->phone, 'payout_method' => PaymentMethod::MtnMomo,
            'delivers_to_hotel' => $delivers, 'delivery_fee' => $delivers ? 500 : 0,
            'opening_hours' => ['mon-sun' => [['07:00', '22:00']]],
        ]);
        $partner->status = PartnerStatus::Active;
        $partner->verified_at = now();
        $partner->save();

        return $partner;
    }
}
