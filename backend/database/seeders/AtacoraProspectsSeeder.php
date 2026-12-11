<?php

namespace Database\Seeders;

use App\Enums\PartnerStatus;
use App\Enums\PartnerType;
use App\Enums\PaymentMethod;
use App\Enums\UserRole;
use App\Models\Amenity;
use App\Models\City;
use App\Models\Partner;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Storage;

/**
 * Hébergements de l'Atacora repérés sur Google Maps et Booking (prospection du 10/12/2026).
 *
 * Ils sont créés « en attente de vérification » : rien n'est visible dans le catalogue
 * tant qu'un admin ne les a pas validés après la visite sur place (fiche terrain).
 * Les chambres et les tarifs ne sont pas saisis : ils doivent venir des établissements.
 * Les photos sont des illustrations libres de droits (Wikimedia Commons), à remplacer
 * par les vraies photos prises sur place. Les fichiers et leurs crédits sont versionnés dans
 * database/seeders/illustrations et copiés sur le disque public au lancement du seeder.
 *
 * php artisan db:seed --class=AtacoraProspectsSeeder
 */
class AtacoraProspectsSeeder extends Seeder
{
    private const SOURCE_GOOGLE = 'Google Maps';

    private const SOURCE_BOOKING = 'Booking';

    private const SOURCE_BOTH = 'Google Maps et Booking';

    public function run(): void
    {
        foreach (['Kouandé', 'Péhunco', 'Kérou', 'Cobly'] as $name) {
            City::firstOrCreate(['slug' => str($name)->slug()], ['name' => $name, 'is_active' => false]);
        }

        // Propriétaire provisoire : chaque fiche sera rattachée au vrai gérant à la signature.
        $owner = User::updateOrCreate(
            ['phone' => '+22990000099'],
            ['name' => 'Prospection Atacora (provisoire)', 'role' => UserRole::Partner, 'is_active' => false],
        );

        $amenities = Amenity::pluck('id', 'code');
        $this->publishIllustrations();
        $credits = json_decode(Storage::disk('public')->get('illustrations/credits.json'), true);
        $rooms = ['room-1', 'room-2', 'room-3', 'room-4', 'room-5', 'room-6'];

        foreach ($this->hotels() as $i => $h) {
            $city = City::where('slug', $h['city'])->firstOrFail();

            $partner = Partner::withTrashed()->firstOrNew(['slug' => str($h['name'].' '.$h['city'])->slug()]);
            $partner->fill([
                'owner_id' => $owner->id,
                'city_id' => $city->id,
                'type' => PartnerType::Hotel,
                'name' => $h['name'],
                'description' => $h['description']."\n\nFiche de prospection (source : {$h['source']}). Informations à confirmer lors de la visite.",
                'district' => $h['district'] ?? null,
                'address' => $h['address'],
                'phone' => $h['phone'] ?? '',
                'whatsapp' => null,
                'payout_phone' => '',
                'payout_method' => PaymentMethod::MtnMomo,
            ]);
            // Ne jamais rétrograder une fiche déjà validée par un admin.
            if (! $partner->exists) {
                $partner->status = PartnerStatus::Pending;
            }
            $partner->save();

            $partner->amenities()->syncWithoutDetaching(
                collect($h['amenities'] ?? [])->map(fn ($code) => $amenities[$code])->all()
            );

            // Photos : n'écrase pas les vraies photos si le partenaire en a déjà ajouté.
            if ($partner->photos()->where('path', 'not like', 'illustrations/%')->doesntExist()) {
                $partner->photos()->where('path', 'like', 'illustrations/%')->delete();
                $keys = array_values(array_filter([$rooms[$i % 6], $rooms[($i + 3) % 6], $h['photo'] ?? null]));
                foreach ($keys as $pos => $key) {
                    $c = $credits[$key];
                    $partner->photos()->create([
                        'path' => 'illustrations/'.$c['file'],
                        'alt' => "Photo d'illustration, pas de l'établissement ({$c['author']}, {$c['license']}, Wikimedia Commons)",
                        'position' => $pos,
                    ]);
                }
            }
        }
    }

    /** Copie les illustrations versionnées sur le disque public (volume vide en production). */
    private function publishIllustrations(): void
    {
        $disk = Storage::disk('public');
        foreach (glob(database_path('seeders/illustrations/*')) as $file) {
            $target = 'illustrations/'.basename($file);
            if (! $disk->exists($target)) {
                $disk->put($target, file_get_contents($file));
            }
        }
    }

    /** @return list<array<string, mixed>> */
    private function hotels(): array
    {
        return [
            // Tanguiéta (ville de lancement)
            ['city' => 'tanguieta', 'name' => 'Hotel Yakti Tanguieta', 'address' => 'Rue Roger Poperty, centre-ville', 'district' => 'Centre-ville',
                'description' => 'Hôtel au centre-ville de Tanguiéta.', 'source' => self::SOURCE_GOOGLE, 'photo' => 'tanguieta'],
            ['city' => 'tanguieta', 'name' => 'Hotel Baobab', 'address' => 'Quartier Yarika', 'district' => 'Yarika', 'phone' => '+2290197440936',
                'description' => 'Hôtel du quartier Yarika à Tanguiéta.', 'source' => self::SOURCE_GOOGLE, 'photo' => 'tanguieta'],
            ['city' => 'tanguieta', 'name' => 'Appartement Tanguieta', 'address' => 'Gorobani', 'district' => 'Gorobani', 'phone' => '+2290164492228',
                'description' => 'Appartement meublé à Gorobani, Tanguiéta.', 'source' => self::SOURCE_GOOGLE, 'photo' => 'tanguieta'],
            ['city' => 'tanguieta', 'name' => 'Pendjari Lodge', 'address' => 'Dans le parc national de la Pendjari', 'district' => 'Parc national de la Pendjari',
                'description' => 'Lodge situé dans le parc national de la Pendjari.', 'source' => self::SOURCE_GOOGLE, 'photo' => 'pendjari'],
            ['city' => 'tanguieta', 'name' => 'Hôtel de la Pendjari', 'address' => 'Dans le parc national de la Pendjari', 'district' => 'Parc national de la Pendjari', 'phone' => '+2290193475464',
                'description' => 'Hôtel situé dans le parc national de la Pendjari.', 'source' => self::SOURCE_GOOGLE, 'photo' => 'pendjari'],

            // Natitingou
            ['city' => 'natitingou', 'name' => 'Hôtel Bellevue', 'address' => 'Quartier Dassagaté, près de la mosquée centrale', 'district' => 'Dassagaté', 'phone' => '+2290197113017',
                'description' => 'Hôtel près de la mosquée centrale de Natitingou. Réception 24h/24 indiquée sur Booking.', 'source' => self::SOURCE_BOTH,
                'amenities' => ['air_conditioning', 'wifi'], 'photo' => 'natitingou'],
            ['city' => 'natitingou', 'name' => 'Hôtel Totora', 'address' => 'Quartier Sountchirantikou', 'district' => 'Sountchirantikou', 'phone' => '+2290162236252',
                'description' => 'Hôtel du quartier Sountchirantikou à Natitingou.', 'source' => self::SOURCE_GOOGLE, 'photo' => 'natitingou'],
            ['city' => 'natitingou', 'name' => 'Gîte Chez Noël', 'address' => 'Centre de Natitingou', 'district' => 'Centre', 'phone' => '+2290197355974',
                'description' => 'Gîte (hébergement sous tente) au centre de Natitingou. Randonnées proposées.', 'source' => self::SOURCE_BOTH,
                'amenities' => ['wifi'], 'photo' => 'tata-somba'],
            ['city' => 'natitingou', 'name' => 'Hôtel Kaba', 'address' => 'Sud de la ville', 'district' => 'Sud', 'phone' => '+2290197652632',
                'description' => 'Hôtel au sud de Natitingou.', 'source' => self::SOURCE_GOOGLE, 'photo' => 'natitingou'],
            ['city' => 'natitingou', 'name' => 'Hôtel Tata Somba', 'address' => 'Au pied de la colline', 'phone' => '+2290123821124',
                'description' => 'Hôtel au pied de la colline de Natitingou.', 'source' => self::SOURCE_GOOGLE, 'photo' => 'tata-somba'],
            ['city' => 'natitingou', 'name' => "Le Jardin de L'Atacora", 'address' => 'À 12,4 km du centre de Natitingou',
                'description' => "Chambres d'hôtes à 12,4 km du centre. Petit-déjeuner compris et location de vélos indiqués sur Booking.", 'source' => self::SOURCE_BOOKING,
                'amenities' => ['wifi'], 'photo' => 'tata-somba'],
            ['city' => 'natitingou', 'name' => 'Nabilou Guest House', 'address' => 'À 4,5 km du centre de Natitingou',
                'description' => 'Villa entière avec cuisine, à 4,5 km du centre.', 'source' => self::SOURCE_BOOKING,
                'amenities' => ['air_conditioning', 'parking'], 'photo' => 'natitingou'],
            ['city' => 'natitingou', 'name' => 'Logement Nature avec Terrasse', 'address' => 'À 4,7 km du centre de Natitingou',
                'description' => 'Maison de vacances avec terrasse, à 4,7 km du centre.', 'source' => self::SOURCE_BOOKING,
                'amenities' => ['parking'], 'photo' => 'natitingou'],

            // Autres communes
            ['city' => 'kouande', 'name' => 'Sakare Hotel', 'address' => 'Quartier PTT', 'district' => 'PTT', 'phone' => '+2290197112088',
                'description' => 'Hôtel du quartier PTT à Kouandé.', 'source' => self::SOURCE_GOOGLE],
            ['city' => 'pehunco', 'name' => 'Adam Hotel', 'address' => 'Sur la RN7', 'phone' => '+2290196444470',
                'description' => 'Hôtel sur la RN7 à Péhunco.', 'source' => self::SOURCE_GOOGLE, 'photo' => 'pehunco'],
            ['city' => 'pehunco', 'name' => 'Motel Mekrou', 'address' => 'Péhunco', 'phone' => '+2290196142281',
                'description' => 'Motel à Péhunco.', 'source' => self::SOURCE_GOOGLE, 'photo' => 'pehunco'],
            ['city' => 'pehunco', 'name' => 'UCOM Pehunco', 'address' => 'Péhunco',
                'description' => 'Maison des producteurs de coton de Péhunco, avec hébergement.', 'source' => self::SOURCE_GOOGLE, 'photo' => 'pehunco'],
            ['city' => 'kerou', 'name' => 'Auberge La Détente', 'address' => 'Sur la RN8', 'phone' => '+2290196037545',
                'description' => 'Auberge sur la RN8 à Kérou.', 'source' => self::SOURCE_GOOGLE, 'photo' => 'kerou'],
            ['city' => 'boukoumbe', 'name' => 'Tina Hôtel', 'address' => 'Sur la RN7',
                'description' => 'Hôtel sur la RN7 à Boukoumbé.', 'source' => self::SOURCE_GOOGLE, 'photo' => 'boukoumbe'],
            ['city' => 'cobly', 'name' => 'Hôtel 2N', 'address' => 'Sur la RN9, centre de Cobly', 'district' => 'Centre',
                'description' => 'Hôtel au centre de Cobly (anciennement Espoir Plus).', 'source' => self::SOURCE_GOOGLE, 'photo' => 'cobly'],
            ['city' => 'cobly', 'name' => 'Hôtel Namoutchaga', 'address' => 'Sur la RN9, centre de Cobly', 'district' => 'Centre', 'phone' => '+2290195075835',
                'description' => 'Hôtel au centre de Cobly.', 'source' => self::SOURCE_GOOGLE, 'photo' => 'cobly'],
        ];
    }
}
