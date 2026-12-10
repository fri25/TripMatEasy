<?php

namespace App\Http\Controllers\Api\Agent;

use App\Enums\BookingStatus;
use App\Enums\OrderStatus;
use App\Http\Controllers\Controller;
use App\Models\Booking;
use App\Models\Order;
use App\Models\Review;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/**
 * Avis réservés aux clients ayant payé, après le séjour ou le repas (CDC 4.1.6).
 */
class ReviewController extends Controller
{
    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'reviewable_type' => ['required', Rule::in(['booking', 'order'])],
            'reviewable_id' => ['required', 'integer'],
            'rating' => ['required', 'integer', 'between:1,5'],
            'comment' => ['nullable', 'string', 'max:1000'],
        ]);
        $user = $request->user();

        $reviewable = $data['reviewable_type'] === 'booking'
            ? Booking::where('user_id', $user->id)->whereIn('status', [BookingStatus::Completed, BookingStatus::Confirmed])->where('check_out', '<=', today())->findOrFail($data['reviewable_id'])
            : Order::where('user_id', $user->id)->where('status', OrderStatus::Delivered)->findOrFail($data['reviewable_id']);

        abort_if($reviewable->review()->exists(), 409, 'Avis déjà déposé.');

        $review = $reviewable->review()->create([
            'user_id' => $user->id,
            'partner_id' => $reviewable->partner_id,
            'rating' => $data['rating'],
            'comment' => $data['comment'] ?? null,
        ]);
        Review::refreshPartnerRating($reviewable->partner_id);

        return response()->json($review, 201);
    }
}
