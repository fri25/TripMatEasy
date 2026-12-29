<?php

namespace App\Http\Controllers;

use App\Enums\BookingStatus;
use App\Enums\OrderStatus;
use App\Models\Booking;
use App\Models\GroupBooking;
use App\Models\Order;
use App\Models\Partner;
use App\Services\Partners\PartnerActionService;
use Illuminate\Http\Request;
use Illuminate\View\View;

/**
 * Liens signés envoyés par WhatsApp / SMS aux partenaires : une page très légère
 * (pas de JavaScript, quelques Ko) avec un bouton. GET affiche, POST agit : les aperçus
 * de liens de WhatsApp (requêtes GET) ne déclenchent donc jamais l'action.
 */
class PartnerLinkController extends Controller
{
    public function booking(Request $request, Booking $booking, PartnerActionService $actions): View
    {
        $booking->load('partner', 'roomType');
        $done = $request->isMethod('post') ? $actions->confirmBooking($booking) : null;
        $booking->refresh();

        return view('partner-link', [
            'partner' => $booking->partner,
            'title' => "Réservation {$booking->reference}",
            'lines' => [
                'Client' => (string) $booking->guest_name,
                'Chambre' => "{$booking->roomType->name} × {$booking->rooms}",
                'Séjour' => "du {$booking->check_in->format('d/m')} au {$booking->check_out->format('d/m')} ({$booking->nights} nuit(s))",
                'Payé' => number_format($booking->total_amount, 0, ',', ' ').' FCFA',
            ],
            'state' => $booking->status->label(),
            'action' => $booking->status === BookingStatus::Paid ? 'Confirmer la réservation' : null,
            'flash' => $done === true ? 'Réservation confirmée. Le client est prévenu.' : ($done === false ? 'Cette réservation n\'est plus à confirmer.' : null),
        ]);
    }

    public function group(Request $request, GroupBooking $mission, Partner $partner, PartnerActionService $actions): View
    {
        $mission->load('structure');
        $bookings = $mission->bookings()->where('partner_id', $partner->id)->with('roomType')->get();
        abort_if($bookings->isEmpty(), 404);
        $count = $request->isMethod('post') ? $actions->confirmGroup($mission, $partner) : null;
        $pending = $mission->bookings()->where('partner_id', $partner->id)->where('status', BookingStatus::Paid)->count();
        $first = $bookings->first();

        return view('partner-link', [
            'partner' => $partner,
            'title' => "Mission {$mission->reference}",
            'lines' => [
                'Structure' => $mission->structure->name,
                'Chambres' => $bookings->groupBy('roomType.name')->map(fn ($g, $n) => count($g)." × {$n}")->implode(', '),
                'Séjour' => "du {$first->check_in->format('d/m')} au {$first->check_out->format('d/m')}",
                'Agents' => $bookings->pluck('guest_name')->filter()->implode(', ') ?: '—',
            ],
            'state' => $pending ? "{$pending} chambre(s) à confirmer" : 'Confirmée',
            'action' => $pending ? 'Confirmer toutes les chambres' : null,
            'flash' => $count !== null ? ($count ? "{$count} chambre(s) confirmée(s). Les agents sont prévenus." : 'Déjà confirmée.') : null,
        ]);
    }

    public function order(Request $request, Order $order, PartnerActionService $actions): View
    {
        $order->load('partner', 'items');
        // « to » : étape affichée sur le bouton, un double appui ne fait pas sauter la suivante
        $next = $request->isMethod('post') ? $actions->advanceOrder($order, OrderStatus::tryFrom((string) $request->input('to'))) : null;
        $order->refresh();
        $step = PartnerActionService::ORDER_STEPS[$order->status->value] ?? null;

        return view('partner-link', [
            'partner' => $order->partner,
            'title' => "Commande {$order->reference}",
            'lines' => [
                'Plats' => $order->items->map(fn ($i) => "{$i->quantity}× {$i->name}")->implode(', '),
                'Mode' => $order->fulfillment->label(),
                'Payé' => number_format($order->total_amount, 0, ',', ' ').' FCFA',
            ],
            'state' => $order->status->label(),
            'to' => $step?->value,
            'action' => $step ? 'Passer à : '.mb_strtolower($step->label()) : null,
            'flash' => $next ? "Commande passée à « {$next->label()} ». Le client est prévenu." : null,
        ]);
    }
}
