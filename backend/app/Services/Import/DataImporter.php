<?php

namespace App\Services\Import;

use App\Enums\PartnerStatus;
use App\Enums\PartnerType;
use App\Enums\PaymentMethod;
use App\Enums\UserRole;
use App\Models\Amenity;
use App\Models\City;
use App\Models\Partner;
use App\Models\Setting;
use App\Models\User;
use App\Support\CsvReader;
use App\Support\Phone;
use Database\Seeders\AtacoraProspectsSeeder;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

/**
 * Import des données réelles (commande tripmateasy:import-data).
 *
 * Règle unique : on CRÉE ce qui manque, on ne modifie JAMAIS ce qui existe.
 * Seule exception : un champ encore vide d'une fiche existante (adresse, GPS…) peut être
 * complété depuis un CSV. Rien n'est supprimé. Relancer l'import ne change donc rien.
 *
 * Les nouvelles fiches importées d'un CSV sont « prospects » (non visibles) : l'admin les publie après
 * avoir rattaché le gérant et son numéro de reversement (sinon le reversement échouerait).
 */
class DataImporter
{
    /** Propriétaire provisoire des fiches de prospection, en attendant le vrai gérant. */
    public const PROVISIONAL_OWNER_PHONE = '+2290190000099';

    /** Mention publique ajoutée à la description d'un hôtel pas encore visité. */
    public const PENDING_NOTE = 'Informations en cours de vérification. Chambres et prix bientôt disponibles.';

    /** Champs qu'un CSV peut compléter sur une fiche existante, seulement s'ils sont vides. */
    private const FILLABLE_IF_EMPTY = ['address', 'district', 'description', 'phone', 'whatsapp', 'latitude', 'longitude'];

    /** @var list<array{action: string, item: string, detail: string}> */
    private array $report = [];

    private bool $dryRun = false;

    /**
     * Réglages, villes, équipements, compte admin et hôtels de la prospection Atacora.
     *
     * @return list<array{action: string, item: string, detail: string}>
     */
    public function baseline(bool $dryRun = false): array
    {
        $this->start($dryRun);

        if (Setting::get('commission_rate') === null) {
            Setting::put('commission_rate', config('platform.commission.default_rate'));
            $this->log('créé', 'Réglage commission_rate', (string) config('platform.commission.default_rate').' %');
        }

        foreach (['Tanguiéta', 'Natitingou', 'Boukoumbé', 'Matéri', 'Toucountouna', 'Kouandé', 'Péhunco', 'Kérou', 'Cobly', 'Ouidah'] as $name) {
            $this->city($name);
        }

        foreach ([
            'air_conditioning' => 'Climatisation', 'generator' => 'Groupe électrogène',
            'wifi' => 'Wi-Fi', 'parking' => 'Parking',
        ] as $code => $label) {
            $amenity = Amenity::firstOrCreate(['code' => $code], ['label' => $label]);
            if ($amenity->wasRecentlyCreated) {
                $this->log('créé', "Équipement {$label}", '');
            }
        }

        if ($phone = Phone::normalize(config('platform.admin.phone'))) {
            $admin = User::firstOrCreate(['phone' => $phone], [
                'name' => config('platform.admin.name'), 'role' => UserRole::Admin, 'is_active' => true,
            ]);
            if ($admin->wasRecentlyCreated) {
                $this->log('créé', 'Compte admin', $phone);
            } elseif ($admin->role !== UserRole::Admin) {
                $this->log('ignoré', 'Compte admin', "{$phone} existe déjà avec le rôle {$admin->role->value} : non modifié");
            }
        }

        $this->prospects();

        return $this->report;
    }

    /**
     * Établissements d'un CSV : nom, type, ville, adresse, telephone, latitude, longitude
     * (+ facultatifs : quartier, description, whatsapp).
     *
     * @return list<array{action: string, item: string, detail: string}>
     */
    public function csv(string $path, bool $dryRun = false): array
    {
        $this->start($dryRun);
        $owner = $this->provisionalOwner();

        foreach (CsvReader::read($path) as ['line' => $line, 'data' => $row]) {
            $name = $row['nom'] ?? null;
            $label = "Ligne {$line}".($name ? " · {$name}" : '');

            if ($name && Str::startsWith(Str::upper($name), 'EXEMPLE')) {
                $this->log('ignoré', $label, "ligne d'exemple du modèle");

                continue;
            }
            if ($errors = $this->validate($row)) {
                $this->log('erreur', $label, implode(' ; ', $errors));

                continue;
            }

            $city = $this->city($row['ville']);
            $values = array_filter([
                'address' => $row['adresse'] ?? null,
                'district' => $row['quartier'] ?? null,
                'description' => $row['description'] ?? null,
                'phone' => CsvReader::phone($row['telephone'] ?? null),
                'whatsapp' => CsvReader::phone($row['whatsapp'] ?? null),
                'latitude' => $this->coordinate($row['latitude'] ?? null),
                'longitude' => $this->coordinate($row['longitude'] ?? null),
            ], fn ($v) => $v !== null);

            $slug = Str::slug($name.' '.$city->slug);
            $partner = Partner::withTrashed()->where('slug', $slug)->first();

            if ($partner?->trashed()) {
                $this->log('ignoré', $label, "fiche « {$slug} » supprimée par un admin : non recréée");

                continue;
            }

            if (! $partner) {
                $partner = new Partner([
                    ...$values,
                    'owner_id' => $owner->id,
                    'city_id' => $city->id,
                    'type' => $this->type($row['type']),
                    'name' => $name,
                    'slug' => $slug,
                    'phone' => $values['phone'] ?? '',
                    'payout_phone' => '',
                    'payout_method' => PaymentMethod::MtnMomo,
                ]);
                // Repéré à l'avance : prospect, invisible tant qu'il n'a pas accepté (l'admin l'active)
                $partner->status = PartnerStatus::Prospect;
                $partner->save();
                $this->log('créé', $label, "{$city->name}, prospect (non visible tant qu'il n'a pas accepté)");

                continue;
            }

            $filled = [];
            foreach (self::FILLABLE_IF_EMPTY as $field) {
                if (isset($values[$field]) && ($partner->{$field} === null || $partner->{$field} === '')) {
                    $partner->{$field} = $values[$field];
                    $filled[] = $field;
                }
            }
            if ($filled) {
                $partner->save();
                $this->log('complété', $label, 'champs vides remplis : '.implode(', ', $filled));
            } else {
                $this->log('inchangé', $label, 'fiche existante');
            }
        }

        return $this->report;
    }

    /** Hôtels repérés en prospection : créés s'ils manquent, jamais modifiés ensuite. */
    private function prospects(): void
    {
        $owner = $this->provisionalOwner();
        $amenities = Amenity::pluck('id', 'code');
        $this->publishIllustrations();
        $credits = json_decode(file_get_contents(database_path('seeders/illustrations/credits.json')), true);
        $rooms = ['room-1', 'room-2', 'room-3', 'room-4', 'room-5', 'room-6'];

        foreach (AtacoraProspectsSeeder::hotels() as $i => $h) {
            $slug = Str::slug($h['name'].' '.$h['city']);
            if (Partner::withTrashed()->where('slug', $slug)->exists()) {
                $this->log('inchangé', $h['name'], 'fiche existante');

                continue;
            }

            $partner = new Partner([
                'owner_id' => $owner->id,
                'city_id' => City::where('slug', $h['city'])->firstOrFail()->id,
                'type' => PartnerType::Hotel,
                'name' => $h['name'],
                'slug' => $slug,
                'description' => $h['description']."\n\n".self::PENDING_NOTE,
                'district' => $h['district'] ?? null,
                'address' => $h['address'],
                'phone' => $h['phone'] ?? '',
                'payout_phone' => '',
                'payout_method' => PaymentMethod::MtnMomo,
            ]);
            $partner->status = PartnerStatus::Active;
            $partner->save();
            $partner->amenities()->sync(collect($h['amenities'] ?? [])->map(fn ($code) => $amenities[$code])->all());

            $keys = array_values(array_filter([$rooms[$i % 6], $rooms[($i + 3) % 6], $h['photo'] ?? null]));
            foreach ($keys as $pos => $key) {
                $c = $credits[$key];
                $partner->photos()->create([
                    'path' => 'illustrations/'.$c['file'],
                    'alt' => "Photo d'illustration, pas de l'établissement ({$c['author']}, {$c['license']}, Wikimedia Commons)",
                    'position' => $pos,
                ]);
            }
            $this->log('créé', $h['name'], 'hôtel de prospection publié');
        }
    }

    /** Ville créée (ouverte) si elle n'existe pas ; une ville existante n'est jamais modifiée. */
    private function city(string $name): City
    {
        $city = City::firstOrCreate(['slug' => Str::slug($name)], ['name' => $name, 'is_active' => true]);
        if ($city->wasRecentlyCreated) {
            $this->log('créé', "Ville {$name}", 'ouverte');
        }

        return $city;
    }

    private function provisionalOwner(): User
    {
        return User::firstOrCreate(['phone' => self::PROVISIONAL_OWNER_PHONE], [
            'name' => 'Propriétaire provisoire (prospection)', 'role' => UserRole::Partner, 'is_active' => false,
        ]);
    }

    /** Copie les illustrations versionnées sur le disque public s'il en manque (jamais en simulation). */
    private function publishIllustrations(): void
    {
        if ($this->dryRun) {
            return;
        }
        $disk = Storage::disk('public');
        foreach (glob(database_path('seeders/illustrations/*')) as $file) {
            $target = 'illustrations/'.basename($file);
            if (! $disk->exists($target)) {
                $disk->put($target, file_get_contents($file));
            }
        }
    }

    /** @return list<string> */
    private function validate(array $row): array
    {
        $errors = [];
        foreach (['nom', 'type', 'ville'] as $required) {
            if (empty($row[$required])) {
                $errors[] = "colonne « {$required} » vide ou absente";
            }
        }
        if (! empty($row['type']) && ! $this->type($row['type'])) {
            $errors[] = "type « {$row['type']} » inconnu (hebergement, restauration ou maquis)";
        }
        foreach (['telephone', 'whatsapp'] as $col) {
            if (CsvReader::phone($row[$col] ?? null) === false) {
                $errors[] = "{$col} « {$row[$col]} » invalide (attendu : +229 01 et 8 chiffres)";
            }
        }
        foreach (['latitude' => 90, 'longitude' => 180] as $col => $max) {
            $v = $row[$col] ?? null;
            if ($v !== null && ($this->coordinate($v) === null || abs((float) $this->coordinate($v)) > $max)) {
                $errors[] = "{$col} « {$v} » invalide (nombre décimal, ex. 6.3622)";
            }
        }
        if (($row['latitude'] ?? null) === null xor ($row['longitude'] ?? null) === null) {
            $errors[] = 'latitude et longitude vont ensemble';
        }

        return $errors;
    }

    private function type(string $value): ?PartnerType
    {
        return match (Str::of($value)->ascii()->lower()->trim()->toString()) {
            'hebergement', 'hotel', 'auberge', 'residence', 'guest house', 'gite' => PartnerType::Hotel,
            'restauration', 'restaurant' => PartnerType::Restaurant,
            'maquis' => PartnerType::Maquis,
            'stand', 'vendeuse', 'vente de rue' => PartnerType::Stand,
            default => null,
        };
    }

    /** « 6,3622 » ou « 6.3622 » → "6.3622" ; null si vide ou non numérique. */
    private function coordinate(?string $value): ?string
    {
        if ($value === null) {
            return null;
        }
        $value = str_replace(',', '.', trim($value));

        return is_numeric($value) ? $value : null;
    }

    private function start(bool $dryRun): void
    {
        $this->report = [];
        $this->dryRun = $dryRun;
    }

    private function log(string $action, string $item, string $detail): void
    {
        $this->report[] = compact('action', 'item', 'detail');
    }
}
