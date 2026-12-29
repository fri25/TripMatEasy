<?php

namespace App\Http\Controllers;

use App\Enums\OrderStatus;
use App\Models\MenuItem;
use App\Models\Order;
use App\Models\Partner;
use App\Services\Partners\PartnerActionService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\URL;
use Illuminate\View\View;

/**
 * Écran vendeur (Vodun Days) : ouvert depuis le lien signé reçu sur WhatsApp, valable 24 h,
 * sans mot de passe ni application. Page serveur très légère (pas de JavaScript) :
 *   - commandes du jour, boutons « En préparation », « Prête », « Récupérée » ;
 *   - interrupteur Ouvert / Fermé ; sur chaque plat, Disponible / Épuisé.
 * GET affiche (rafraîchi toutes les 30 s), POST agit puis revient sur la page (pas de double
 * envoi en rechargeant). Les aperçus de liens WhatsApp (GET) ne déclenchent jamais d'action.
 */
class VendorScreenController extends Controller
{
    public const LINK_HOURS = 24;

    /** Lien signé vers l'écran du vendeur, éventuellement sur une commande précise. */
    public static function link(Partner $partner, ?Order $order = null): string
    {
        return URL::temporarySignedRoute('vendor.screen', now()->addHours(self::LINK_HOURS),
            array_filter(['partner' => $partner->id, 'commande' => $order?->id]));
    }

    public function show(Request $request, Partner $partner): View
    {
        $today = now(config('platform.payouts.timezone'))->toDateString();
        $orders = Order::where('partner_id', $partner->id)
            ->whereNotIn('status', [OrderStatus::PendingPayment])
            // Commandes du jour, et celles d'avant encore en cours
            ->where(fn ($q) => $q->whereDate('pickup_day', $today)
                ->orWhereIn('status', [OrderStatus::Received, OrderStatus::PayOnSite, OrderStatus::Preparing, OrderStatus::Ready]))
            ->with('items')
            ->orderByRaw("CASE status WHEN 'ready' THEN 0 WHEN 'preparing' THEN 1 WHEN 'received' THEN 2 WHEN 'pay_on_site' THEN 2 ELSE 3 END")
            ->orderBy('pickup_number')
            ->get();

        return view('vendor-screen', [
            'partner' => $partner,
            'orders' => $orders,
            'items' => $partner->menuItems()->orderBy('name')->get(),
            'highlight' => (int) $request->query('commande'),
            'flash' => session('flash'),
            'next' => PartnerActionService::ORDER_STEPS,
        ]);
    }

    public function act(Request $request, Partner $partner, PartnerActionService $actions): RedirectResponse
    {
        $data = $request->validate([
            'action' => ['required', 'in:advance,open,close,item'],
            'order_id' => ['required_if:action,advance', 'integer'],
            // Étape affichée sur le bouton : un double appui ne fait pas sauter la suivante
            'to' => ['nullable', 'in:preparing,ready,delivered'],
            'item_id' => ['required_if:action,item', 'integer'],
            'available' => ['required_if:action,item', 'boolean'],
        ]);

        $flash = match ($data['action']) {
            'advance' => $this->advance($partner, (int) $data['order_id'], OrderStatus::tryFrom($data['to'] ?? ''), $actions),
            'open', 'close' => $this->setOpen($partner, $data['action'] === 'open'),
            'item' => $this->setItem($partner, (int) $data['item_id'], (bool) $data['available']),
        };

        // Même adresse signée (avec ses paramètres) : la page se recharge sans renvoyer l'action
        return redirect()->to($request->fullUrl())->with('flash', $flash);
    }

    private function advance(Partner $partner, int $orderId, ?OrderStatus $to, PartnerActionService $actions): string
    {
        $order = Order::where('partner_id', $partner->id)->findOrFail($orderId);
        $next = $actions->advanceOrder($order, $to);

        return $next
            ? "Commande {$order->pickup_code} : {$order->refresh()->status_label}."
            : "La commande {$order->pickup_code} est déjà « {$order->refresh()->status_label} ».";
    }

    private function setOpen(Partner $partner, bool $open): string
    {
        $partner->update(['is_open' => $open]);

        // La recherche « autour de moi » est en cache 30 s : visible des clients d'ici là
        return $open ? 'Vous êtes OUVERT : les clients vous voient (d\'ici 30 secondes).' : 'Vous êtes FERMÉ : plus de nouvelles commandes.';
    }

    private function setItem(Partner $partner, int $itemId, bool $available): string
    {
        $item = MenuItem::where('partner_id', $partner->id)->findOrFail($itemId);
        $item->update(['is_available' => $available]);

        return $available ? "« {$item->name} » est de nouveau disponible." : "« {$item->name} » est marqué épuisé.";
    }
}
