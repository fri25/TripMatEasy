<?php

namespace App\Http\Controllers\Api;

use App\Enums\BookingStatus;
use App\Enums\OrderStatus;
use App\Http\Controllers\Controller;
use App\Http\Controllers\VendorScreenController;
use App\Models\Booking;
use App\Models\GroupBooking;
use App\Models\Order;
use App\Models\Partner;
use App\Models\WebhookEvent;
use App\Services\Notifications\NotificationService;
use App\Services\Partners\PartnerActionService;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Collection;
use App\Support\Phone;

/**
 * Webhook de l'API WhatsApp Business : le partenaire agit depuis WhatsApp.
 *  - bouton « Confirmer » / « En préparation » (payload booking.confirm:ID, order.advance:ID:ÉTAPE, group.confirm:ID:PARTNER)
 *  - réponse texte « OK » : traite la seule action en attente pour ce numéro
 * L'expéditeur doit être le numéro WhatsApp (ou téléphone) enregistré de l'établissement.
 */
class WhatsAppWebhookController extends Controller
{
    public function __construct(
        private readonly PartnerActionService $actions,
        private readonly NotificationService $notifications,
    ) {}

    /** Vérification de l'URL par Meta lors de la configuration. */
    public function verify(Request $request): Response
    {
        $token = (string) config('services.whatsapp.verify_token');
        abort_unless(
            $token !== '' // non configuré : une demande sans jeton ne doit pas passer
            && $request->query('hub_mode') === 'subscribe'
            && hash_equals($token, (string) $request->query('hub_verify_token')),
            403,
        );

        // Texte brut : la valeur vient de l'adresse, elle ne doit jamais être lue comme du HTML
        return response((string) $request->query('hub_challenge'))->header('Content-Type', 'text/plain; charset=UTF-8');
    }

    public function receive(Request $request): JsonResponse
    {
        $secret = (string) config('services.whatsapp.app_secret');
        $expected = 'sha256='.hash_hmac('sha256', $request->getContent(), $secret);
        abort_unless($secret && hash_equals($expected, (string) $request->header('X-Hub-Signature-256')), 401);

        foreach ($request->input('entry', []) as $entry) {
            foreach ($entry['changes'] ?? [] as $change) {
                foreach ($change['value']['messages'] ?? [] as $message) {
                    $this->handle($message);
                }
            }
        }

        return response()->json(['received' => true]); // Meta attend un 200 rapide
    }

    private function handle(array $message): void
    {
        try {
            WebhookEvent::create([
                'provider' => 'whatsapp', 'event_id' => (string) ($message['id'] ?? uniqid()), 'type' => (string) ($message['type'] ?? 'unknown'),
                'payload' => $message, 'signature_valid' => true, 'processed_at' => now(),
            ]);
        } catch (UniqueConstraintViolationException) {
            return; // Meta renvoie parfois le même message : déjà traité
        }

        $from = ltrim((string) Phone::normalize('+'.preg_replace('/\D/', '', (string) ($message['from'] ?? ''))), '+');
        $partners = $this->partnersFor($from);
        if ($partners->isEmpty()) {
            return; // numéro inconnu : on ignore (agents, spam)
        }

        $payload = $message['button']['payload'] ?? $message['interactive']['button_reply']['id'] ?? null;
        $text = mb_strtolower(trim((string) ($message['text']['body'] ?? $message['button']['text'] ?? '')));

        $reply = match (true) {
            (bool) $payload => $this->runPayload($payload, $partners),
            $this->isYes($text) => $this->runPending($partners),
            // « LIEN », « COMMANDES », « MENU » : nouveau lien vers l'écran vendeur (valable 24 h)
            in_array($text, ['lien', 'commandes', 'commande', 'menu', 'ouvrir'], true) => $this->vendorLinks($partners),
            default => null,
        };
        if ($reply) {
            $this->notifications->reply('+'.$from, $reply);
        }
    }

    private function runPayload(string $payload, Collection $partners): string
    {
        $parts = explode(':', $payload);
        $ids = $partners->pluck('id');

        return match ($parts[0]) {
            'booking.confirm' => ($b = Booking::whereIn('partner_id', $ids)->find($parts[1] ?? 0))
                ? ($this->actions->confirmBooking($b) ? "Réservation {$b->reference} confirmée. Le client est prévenu." : "La réservation {$b->reference} n'est plus à confirmer ({$b->status->label()}).")
                : 'Réservation introuvable pour votre établissement.',
            'group.confirm' => ($m = GroupBooking::find($parts[1] ?? 0)) && $ids->contains((int) ($parts[2] ?? 0))
                ? (($n = $this->actions->confirmGroup($m, Partner::find($parts[2]))) ? "{$n} chambre(s) de la mission {$m->reference} confirmée(s)." : "La mission {$m->reference} est déjà confirmée.")
                : 'Mission introuvable pour votre établissement.',
            'order.advance' => ($o = Order::whereIn('partner_id', $ids)->find($parts[1] ?? 0))
                ? (($s = $this->actions->advanceOrder($o, OrderStatus::tryFrom($parts[2] ?? ''))) ? "Commande {$o->reference} : {$s->label()}.".$this->nextHint($s) : "La commande {$o->reference} est déjà {$o->refresh()->status->label()}.")
                : 'Commande introuvable pour votre établissement.',
            default => 'Action inconnue.',
        };
    }

    /** « OK » : confirme la réservation ou fait avancer la commande, s'il n'y en a qu'une en attente. */
    private function runPending(Collection $partners): string
    {
        $ids = $partners->pluck('id');
        $bookings = Booking::whereIn('partner_id', $ids)->where('status', BookingStatus::Paid)->orderBy('check_in')->get();
        $orders = Order::whereIn('partner_id', $ids)->whereIn('status', [OrderStatus::Received, OrderStatus::PayOnSite, OrderStatus::Preparing, OrderStatus::Ready])->oldest()->get();
        $total = $bookings->count() + $orders->count();

        if ($total === 0) {
            return 'Rien en attente pour le moment. Merci !';
        }
        if ($total > 1) {
            return "Vous avez {$total} demandes en attente : utilisez le bouton de chaque message, ou votre espace : ".rtrim(config('platform.frontend_url'), '/').'/partenaire';
        }

        return $bookings->isNotEmpty()
            ? $this->runPayload("booking.confirm:{$bookings->first()->id}", $partners)
            : $this->runPayload("order.advance:{$orders->first()->id}", $partners);
    }

    private function vendorLinks(Collection $partners): string
    {
        return $partners->map(fn (Partner $p) => "{$p->name} (commandes, Ouvert / Fermé, plats épuisés) : ".VendorScreenController::link($p))
            ->implode("\n")."\nLien valable 24 h.";
    }

    private function nextHint(OrderStatus $status): string
    {
        $next = PartnerActionService::ORDER_STEPS[$status->value] ?? null;

        return $next ? ' Répondez OK quand elle est '.mb_strtolower($next->label()).'.' : '';
    }

    private function isYes(string $text): bool
    {
        return in_array(trim($text, " .!✓"), ['ok', 'oui', '1', 'confirmer', 'confirmé', 'd\'accord', 'dac'], true);
    }

    /** Établissements dont le WhatsApp ou le téléphone correspond à l'expéditeur. */
    private function partnersFor(string $digits): Collection
    {
        if (strlen($digits) < 8) {
            return collect();
        }

        return Partner::whereIn('status', ['active', 'pending'])->get(['id', 'name', 'phone', 'whatsapp'])
            ->filter(fn (Partner $p) => in_array($digits, [preg_replace('/\D/', '', (string) $p->whatsapp), preg_replace('/\D/', '', $p->phone)], true))
            ->values();
    }
}
