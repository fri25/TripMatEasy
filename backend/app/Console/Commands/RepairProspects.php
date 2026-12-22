<?php

namespace App\Console\Commands;

use App\Enums\PartnerStatus;
use App\Enums\PaymentMethod;
use App\Enums\PayoutStatus;
use App\Enums\UserRole;
use App\Models\City;
use App\Models\Partner;
use App\Models\Payout;
use App\Models\User;
use App\Services\Import\DataImporter;
use App\Support\CsvReader;
use Database\Seeders\AtacoraProspectsSeeder;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Symfony\Component\Console\Output\OutputInterface;

/**
 * Réparation ponctuelle après les déploiements qui relançaient ProductionSeeder (11/12/2026 →).
 * Chaque déploiement remettait sur les 21 hôtels de prospection : propriétaire provisoire,
 * payout_phone vide, téléphone / WhatsApp / nom / description d'origine.
 *
 * 1. Diagnostic (lecture seule)   php artisan tripmateasy:repair-prospects
 * 2. Fichier à compléter          php artisan tripmateasy:repair-prospects --export > corrections.csv
 * 3. Simulation                   php artisan tripmateasy:repair-prospects --file=corrections.csv --dry-run
 * 4. Application                  php artisan tripmateasy:repair-prospects --file=corrections.csv
 *
 * Une cellule vide ou identique à la valeur actuelle ne change rien. Tout ou rien.
 */
class RepairProspects extends Command
{
    protected $signature = 'tripmateasy:repair-prospects
        {--export : écrit sur la sortie un CSV de corrections pré-rempli avec les valeurs actuelles}
        {--file= : CSV de corrections (slug;proprietaire_nom;proprietaire_telephone;telephone;whatsapp;payout_phone;payout_method;statut)}
        {--fermer-villes= : slugs des villes à fermer, séparés par des virgules (ex. kerou,cobly)}
        {--dry-run : affiche ce qui changerait, sans rien enregistrer}';

    protected $description = 'Diagnostique et répare les fiches écrasées par les anciens déploiements';

    private const COLUMNS = ['slug', 'nom', 'proprietaire_nom', 'proprietaire_telephone', 'telephone', 'whatsapp', 'payout_phone', 'payout_method', 'statut'];

    /** @var list<array{0: string, 1: string, 2: string}> */
    private array $changes = [];

    /** @var list<string> */
    private array $errors = [];

    public function handle(): int
    {
        [$this->changes, $this->errors] = [[], []]; // l'instance peut être réutilisée

        if ($this->option('export')) {
            return $this->export();
        }
        if (! $this->option('file') && ! $this->option('fermer-villes')) {
            $this->diagnose();

            return self::SUCCESS;
        }

        return $this->repair();
    }

    private function diagnose(): void
    {
        $this->info('1. Hôtels de prospection');
        $rows = [];
        foreach ($this->prospects() as $slug => $partner) {
            if (! $partner) {
                $rows[] = [$slug, 'ABSENTE', '', '', ''];

                continue;
            }
            $known = Payout::where('partner_id', $partner->id)->where('payout_phone', '!=', '')
                ->distinct()->pluck('payout_phone')->implode(', ');
            $rows[] = [
                $slug,
                $partner->trashed() ? 'supprimée' : $partner->status->value,
                $this->isProvisional($partner) ? 'PROVISOIRE' : "{$partner->owner?->name} {$partner->owner?->phone}",
                $partner->payout_phone !== '' ? $partner->payout_phone : 'VIDE',
                $known,
            ];
        }
        $this->table(['Fiche (slug)', 'Statut', 'Propriétaire', 'N° de reversement', 'N° déjà utilisés pour un reversement'], $rows);

        $this->info('2. Comptes partenaires sans établissement (rattachement probablement perdu)');
        $orphans = User::where('role', UserRole::Partner)
            ->where('phone', '!=', DataImporter::PROVISIONAL_OWNER_PHONE)
            ->whereDoesntHave('partners')
            ->get(['name', 'phone', 'created_at']);
        $orphans->isEmpty()
            ? $this->line('   Aucun.')
            : $this->table(['Nom', 'Téléphone', 'Créé le'], $orphans->map(fn ($u) => [$u->name, $u->phone, $u->created_at])->all());

        $this->info('3. Reversements bloqués faute de numéro');
        $blocked = Payout::with('partner:id,slug')->where('payout_phone', '')
            ->whereIn('status', [PayoutStatus::Pending, PayoutStatus::Failed])->get();
        $blocked->isEmpty()
            ? $this->line('   Aucun.')
            : $this->table(['Clé', 'Fiche', 'Montant net', 'Statut'], $blocked->map(fn ($p) => [$p->idempotency_key, $p->partner?->slug, $p->net_amount, $p->status->value])->all());

        $this->info('4. Villes');
        $this->table(['Slug', 'Nom', 'Ouverte'], City::orderBy('name')->get()->map(fn ($c) => [$c->slug, $c->name, $c->is_active ? 'oui' : 'non'])->all());
        $this->line('   Aucun écran admin ne permet de fermer une ville : seules des villes fermées à la main en base ont pu être rouvertes.');
    }

    private function export(): int
    {
        $csv = fopen('php://temp', 'r+');
        fwrite($csv, "\xEF\xBB\xBF"); // BOM : accents corrects à l'ouverture dans Excel
        fputcsv($csv, self::COLUMNS, ';', '"', '');
        foreach ($this->prospects() as $slug => $partner) {
            if (! $partner || $partner->trashed()) {
                continue;
            }
            $provisional = $this->isProvisional($partner);
            fputcsv($csv, [
                $slug, $partner->name,
                $provisional ? '' : $partner->owner?->name,
                $provisional ? '' : $partner->owner?->phone,
                $partner->phone, $partner->whatsapp, $partner->payout_phone,
                $partner->payout_method?->value, $partner->status->value,
            ], ';', '"', '');
        }
        rewind($csv);
        $this->output->write(stream_get_contents($csv), false, OutputInterface::OUTPUT_RAW);
        fclose($csv);

        return self::SUCCESS;
    }

    private function repair(): int
    {
        DB::beginTransaction();

        if ($file = $this->option('file')) {
            if (! is_file($file)) {
                DB::rollBack();
                $this->error("Fichier introuvable : {$file}");

                return self::FAILURE;
            }
            foreach (CsvReader::read($file) as ['line' => $line, 'data' => $row]) {
                $this->repairRow($line, $row);
            }
        }

        foreach (array_filter(array_map('trim', explode(',', (string) $this->option('fermer-villes')))) as $slug) {
            $city = City::where('slug', $slug)->first();
            if (! $city) {
                $this->errors[] = "Ville « {$slug} » inconnue";
            } elseif ($city->is_active) {
                $city->update(['is_active' => false]);
                $this->changes[] = ["Ville {$city->name}", 'is_active', 'oui → non'];
            }
        }

        $this->errors || $this->option('dry-run') ? DB::rollBack() : DB::commit();

        $this->changes
            ? $this->table(['Élément', 'Champ', 'Avant → après'], $this->changes)
            : $this->line('Aucun changement.');

        if ($this->errors) {
            foreach ($this->errors as $error) {
                $this->error($error);
            }
            $this->error("RIEN n'a été enregistré. Corrigez puis relancez.");

            return self::FAILURE;
        }

        $this->option('dry-run')
            ? $this->warn('Simulation (--dry-run) : rien n\'a été enregistré.')
            : $this->info(count($this->changes).' changement(s) enregistré(s). Relancez les reversements débloqués depuis l\'admin (Reversements).');

        return self::SUCCESS;
    }

    private function repairRow(int $line, array $row): void
    {
        $partner = isset($row['slug']) ? Partner::with('owner')->where('slug', $row['slug'])->first() : null;
        if (! $partner) {
            $this->errors[] = "Ligne {$line} : fiche « ".($row['slug'] ?? '').' » introuvable';

            return;
        }
        $label = $partner->name;
        $rowErrors = [];

        $phones = [];
        foreach (['proprietaire_telephone', 'telephone', 'whatsapp', 'payout_phone'] as $col) {
            $phones[$col] = CsvReader::phone($row[$col] ?? null);
            if ($phones[$col] === false) {
                $rowErrors[] = "{$col} « {$row[$col]} » invalide";
            }
        }

        $method = match (Str::lower((string) ($row['payout_method'] ?? ''))) {
            '' => null,
            'mtn', 'mtn_momo', 'momo' => PaymentMethod::MtnMomo,
            'moov', 'moov_money', 'flooz' => PaymentMethod::MoovMoney,
            default => false,
        };
        if ($method === false) {
            $rowErrors[] = "payout_method « {$row['payout_method']} » invalide (mtn_momo ou moov_money)";
        }

        $status = match (Str::of((string) ($row['statut'] ?? ''))->ascii()->lower()->toString()) {
            '' => null,
            'active', 'actif', 'publie' => PartnerStatus::Active,
            'pending', 'en attente' => PartnerStatus::Pending,
            'prospect' => PartnerStatus::Prospect,
            'suspended', 'suspendu' => PartnerStatus::Suspended,
            default => false,
        };
        if ($status === false) {
            $rowErrors[] = "statut « {$row['statut']} » invalide (active, pending ou suspended)";
        }

        $owner = null;
        if ($phones['proprietaire_telephone'] && $phones['proprietaire_telephone'] !== $partner->owner?->phone) {
            $owner = User::where('phone', $phones['proprietaire_telephone'])->first();
            if ($owner && ! in_array($owner->role, [UserRole::Partner, UserRole::Admin], true)) {
                $rowErrors[] = "le compte {$owner->phone} a le rôle {$owner->role->value}, pas partenaire";
            } elseif (! $owner && empty($row['proprietaire_nom'])) {
                $rowErrors[] = 'proprietaire_nom obligatoire pour un nouveau compte propriétaire';
            }
        }

        if ($rowErrors) {
            $this->errors[] = "Ligne {$line} ({$label}) : ".implode(' ; ', $rowErrors);

            return;
        }

        if ($phones['proprietaire_telephone'] && $phones['proprietaire_telephone'] !== $partner->owner?->phone) {
            $owner ??= User::create(['phone' => $phones['proprietaire_telephone'], 'name' => $row['proprietaire_nom'], 'role' => UserRole::Partner]);
            $this->changes[] = [$label, 'propriétaire', ($partner->owner?->phone ?? '—').' → '.$owner->phone];
            $partner->owner_id = $owner->id;
        }

        foreach (['telephone' => 'phone', 'whatsapp' => 'whatsapp', 'payout_phone' => 'payout_phone'] as $col => $field) {
            if ($phones[$col] && $phones[$col] !== $partner->{$field}) {
                $this->changes[] = [$label, $field, ($partner->{$field} ?: '(vide)').' → '.$phones[$col]];
                $partner->{$field} = $phones[$col];
            }
        }
        if ($method && $method !== $partner->payout_method) {
            $this->changes[] = [$label, 'payout_method', "{$partner->payout_method?->value} → {$method->value}"];
            $partner->payout_method = $method;
        }
        if ($status && $status !== $partner->status) {
            $this->changes[] = [$label, 'statut', "{$partner->status->value} → {$status->value}"];
            $partner->status = $status;
        }
        if ($partner->status === PartnerStatus::Active && $partner->payout_phone === '') {
            $this->changes[] = [$label, 'ATTENTION', 'publiée sans numéro de reversement : les reversements échoueront'];
        }
        $partner->save();

        // Reversements créés pendant que le numéro était vide : on leur donne le bon numéro.
        if ($partner->payout_phone !== '') {
            Payout::where('partner_id', $partner->id)->where('payout_phone', '')
                ->whereIn('status', [PayoutStatus::Pending, PayoutStatus::Failed])
                ->each(function (Payout $payout) use ($partner, $label) {
                    $payout->update(['payout_phone' => $partner->payout_phone, 'payout_method' => $partner->payout_method]);
                    $this->changes[] = [$label, "reversement {$payout->idempotency_key}", "numéro complété ({$payout->net_amount} FCFA, à relancer)"];
                });
        }
    }

    /** @return array<string, ?Partner> slug → fiche (supprimées comprises), dans l'ordre de la prospection */
    private function prospects(): array
    {
        $slugs = collect(AtacoraProspectsSeeder::hotels())->map(fn ($h) => Str::slug($h['name'].' '.$h['city']));
        $partners = Partner::withTrashed()->with('owner:id,name,phone')->whereIn('slug', $slugs)->get()->keyBy('slug');

        return $slugs->mapWithKeys(fn ($slug) => [$slug => $partners->get($slug)])->all();
    }

    private function isProvisional(Partner $partner): bool
    {
        return $partner->owner?->phone === DataImporter::PROVISIONAL_OWNER_PHONE;
    }
}
