<?php

namespace App\Http\Controllers\Api\Admin;

use App\Enums\PartnerStatus;
use App\Enums\PartnerType;
use App\Enums\PaymentMethod;
use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Http\Controllers\VendorScreenController;
use App\Models\City;
use App\Models\Partner;
use App\Models\User;
use App\Services\Notifications\Message;
use App\Services\Notifications\NotificationService;
use App\Services\Partners\PhotoCompressor;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Throwable;

/**
 * Inscription d'un vendeur sur le terrain (Vodun Days), en moins de 5 minutes, par un agent
 * de la plateforme, avec le vendeur et son accord : nom, WhatsApp, numéro de reversement,
 * photo, menu et position GPS prise sur le téléphone de l'agent.
 *
 * Le vendeur est créé « actif » et ouvert : visible tout de suite dans « autour de moi ».
 * Il reçoit sur WhatsApp le lien de son écran (commandes, Ouvert / Fermé, plats épuisés).
 */
class FieldSignupController extends Controller
{
    public function store(Request $request, PhotoCompressor $compressor, NotificationService $notifications): JsonResponse
    {
        $phone = ['regex:/^\+229\d{8,10}$/'];
        $data = $request->validate([
            'name' => ['required', 'string', 'max:150'],
            'type' => ['required', Rule::in([PartnerType::Maquis->value, PartnerType::Stand->value, PartnerType::Restaurant->value])],
            'city' => ['nullable', 'exists:cities,slug'],
            'district' => ['nullable', 'string', 'max:120'],
            'owner_name' => ['nullable', 'string', 'max:120'],
            'whatsapp' => ['required', ...$phone],
            'payout_phone' => ['required', ...$phone],
            'payout_method' => ['required', Rule::in([PaymentMethod::MtnMomo->value, PaymentMethod::MoovMoney->value])],
            'latitude' => ['required', 'numeric', 'between:-90,90'],
            'longitude' => ['required', 'numeric', 'between:-180,180'],
            'photo' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp', 'max:15360'],
            'items' => ['required', 'array', 'min:1', 'max:40'],
            'items.*.name' => ['required', 'string', 'max:120'],
            'items.*.price' => ['required', 'integer', 'between:50,100000'],
            'items.*.photo' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp', 'max:15360'],
        ], [
            'regex' => 'Numéro au format +229 suivi de 8 à 10 chiffres.',
            'latitude.required' => 'Position GPS manquante : touchez « Prendre la position » à côté du vendeur.',
            'items.required' => 'Ajoutez au moins un plat.',
        ]);

        $city = City::where('slug', $data['city'] ?? 'ouidah')->firstOrFail();
        $stored = [];

        try {
            $partner = DB::transaction(function () use ($data, $city, $request, $compressor, &$stored) {
                $owner = $this->owner($data['owner_name'] ?? $data['name'], $data['whatsapp']);

                $partner = new Partner([
                    'city_id' => $city->id,
                    'type' => $data['type'],
                    'name' => $data['name'],
                    'district' => $data['district'] ?? null,
                    'latitude' => $data['latitude'],
                    'longitude' => $data['longitude'],
                    'phone' => $data['whatsapp'],
                    'whatsapp' => $data['whatsapp'],
                    'payout_phone' => $data['payout_phone'],
                    'payout_method' => $data['payout_method'],
                    'is_open' => true,
                ]);
                $partner->owner_id = $owner->id;
                $partner->slug = Str::slug($data['name'].' '.$city->slug).'-'.Str::lower(Str::random(4));
                // Inscrit avec lui, sur place, avec son accord : actif et vérifié tout de suite
                $partner->status = PartnerStatus::Active;
                $partner->verified_at = now();
                $partner->verified_by = $request->user()->id;
                $partner->save();

                if ($request->hasFile('photo')) {
                    $stored[] = $path = $compressor->store($request->file('photo'), "partners/{$partner->id}");
                    $partner->photos()->create(['path' => $path, 'alt' => $partner->name, 'position' => 0]);
                }

                $category = $partner->menuCategories()->create(['name' => 'Menu', 'position' => 1]);
                foreach ($data['items'] as $i => $line) {
                    $item = $partner->menuItems()->create([
                        'menu_category_id' => $category->id, 'name' => $line['name'], 'price' => $line['price'], 'is_available' => true,
                    ]);
                    if ($file = $request->file("items.$i.photo")) {
                        $stored[] = $path = $compressor->store($file, "partners/{$partner->id}/menu");
                        $item->photos()->create(['path' => $path, 'alt' => $item->name, 'position' => 0]);
                    }
                }

                return $partner;
            });
        } catch (Throwable $e) {
            // Rien n'est enregistré : on retire aussi les photos déjà écrites sur le disque
            Storage::disk('public')->delete($stored);
            throw $e;
        }

        $link = VendorScreenController::link($partner);
        $notifications->send($partner->whatsapp, Message::make(
            'vendor_welcome',
            "Bienvenue sur Mission&Séjour, {$partner->name} ! Les visiteurs des Vodun Days vous trouvent et commandent. Chaque commande arrive ici sur WhatsApp. Vos commandes, Ouvert / Fermé et plats épuisés :",
            $partner,
            [$partner->name],
            link: $link,
        ));

        return response()->json([
            'partner' => $partner->load('menuItems:id,partner_id,name,price', 'photos')->makeVisible(Partner::PRIVATE_FIELDS),
            'vendor_link' => $link,
        ], 201);
    }

    private function owner(string $name, string $phone): User
    {
        $owner = User::firstOrCreate(['phone' => $phone], ['name' => $name, 'role' => UserRole::Partner]);
        if ($owner->role !== UserRole::Partner && $owner->role !== UserRole::Admin) {
            $owner->update(['role' => UserRole::Partner]);
        }
        if (! $owner->is_active) {
            $owner->update(['is_active' => true]);
        }

        return $owner;
    }
}
