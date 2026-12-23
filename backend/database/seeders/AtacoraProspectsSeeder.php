<?php

namespace Database\Seeders;

use App\Services\Import\DataImporter;
use Illuminate\Database\Seeder;

/**
 * Hébergements de l'Atacora repérés sur Google Maps et Booking (prospection du 10/12/2026).
 *
 * Les chambres et les tarifs ne sont pas saisis : ils doivent venir des établissements.
 * Les photos sont des illustrations libres de droits (Wikimedia Commons), à remplacer
 * par les vraies photos prises sur place. Les fichiers et leurs crédits sont versionnés dans
 * database/seeders/illustrations et copiés sur le disque public à l'import.
 *
 * En production : php artisan tripmateasy:import-data, lancé à la main, jamais au déploiement.
 * Une fiche existante n'est jamais modifiée (voir DataImporter).
 */
class AtacoraProspectsSeeder extends Seeder
{
    private const SOURCE_GOOGLE = 'Google Maps';

    private const SOURCE_BOOKING = 'Booking';

    private const SOURCE_BOTH = 'Google Maps et Booking';

    public function run(): void
    {
        app(DataImporter::class)->baseline();
    }

    /** @return list<array<string, mixed>> */
    public static function hotels(): array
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
