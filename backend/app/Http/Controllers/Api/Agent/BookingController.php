<?php

namespace App\Http\Controllers\Api\Agent;

use App\Enums\BookingStatus;
use App\Enums\PartnerStatus;
use App\Enums\PaymentStatus;
use App\Http\Controllers\Controller;
use App\Models\Booking;
use App\Models\RoomType;
use App\Services\Booking\AvailabilityService;
use App\Support\Settings;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class BookingController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        // Tout ce qu'il faut pour présenter la réservation à l'hôtel sans réseau (billet hors ligne) :
        // la réponse est gardée par le service worker.
        return response()->json(
            $request->user()->bookings()->with([
                'partner:id,name,slug,phone,whatsapp,address,district',
                'roomType:id,name',
                'payments' => fn ($q) => $q->where('status', PaymentStatus::Approved)->whereNull('refund_required_at')
                    ->select('id', 'reference', 'payable_type', 'payable_id', 'amount', 'method', 'paid_at')
                    ->with('receipt:id,number,documentable_type,documentable_id'),
            ])->latest()->get()
        );
    }

    public function store(Request $request, AvailabilityService $availability): JsonResponse
    {
        $data = $request->validate([
            'room_type_id' => ['required', 'exists:room_types,id'],
            'check_in' => ['required', 'date', 'after_or_equal:today'],
            'check_out' => ['required', 'date', 'after:check_in'],
            'rooms' => ['nullable', 'integer', 'min:1', 'max:10'],
        ]);
        // Une chambre se paie en ligne : sans ce paiement, la réservation expirerait toute seule
        abort_unless(Settings::onlinePayment(), 409, 'La réservation en ligne n\'est pas disponible pour le moment : contactez directement l\'hôtel.');
        $rooms = $data['rooms'] ?? 1;
        [$in, $out] = [CarbonImmutable::parse($data['check_in']), CarbonImmutable::parse($data['check_out'])];

        // Verrou sur le type de chambre : les réservations simultanées passent une par une,
        // la dernière chambre ne peut donc être prise qu'une fois.
        $booking = DB::transaction(function () use ($data, $rooms, $in, $out, $availability, $request) {
            $roomType = RoomType::with('partner')->lockForUpdate()->findOrFail($data['room_type_id']);
            // Établissement suspendu ou chambre retirée : la fiche peut encore être en cache chez le client
            if ($roomType->partner->status !== PartnerStatus::Active || ! $roomType->is_active) {
                throw ValidationException::withMessages(['room_type_id' => 'Cette chambre n\'est plus proposée à la réservation.']);
            }
            if ($availability->availableRooms($roomType, $in, $out) < $rooms) {
                throw ValidationException::withMessages(['room_type_id' => 'Plus assez de chambres disponibles sur ces dates.']);
            }
            $total = $availability->price($roomType, $in, $out, $rooms);
            $nights = (int) $in->diffInDays($out);

            return Booking::create([
                'user_id' => $request->user()->id,
                'partner_id' => $roomType->partner_id,
                'room_type_id' => $roomType->id,
                'check_in' => $in,
                'check_out' => $out,
                'nights' => $nights,
                'rooms' => $rooms,
                'unit_price' => intdiv($total, $nights * $rooms),
                'total_amount' => $total,
                'guest_name' => $request->user()->name,
                'guest_phone' => $request->user()->phone,
                'status' => BookingStatus::PendingPayment,
                'expires_at' => now()->addMinutes(Booking::holdMinutes()),
            ]);
        });

        return response()->json($booking->load('partner:id,name', 'roomType:id,name'), 201);
    }

    public function show(Request $request, Booking $booking): JsonResponse
    {
        abort_unless($booking->user_id === $request->user()->id, 404);

        return response()->json($booking->load('partner.city', 'roomType', 'payments', 'review'));
    }
}
