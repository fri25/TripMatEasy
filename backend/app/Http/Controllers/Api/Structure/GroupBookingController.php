<?php

namespace App\Http\Controllers\Api\Structure;

use App\Enums\GroupBookingStatus;
use App\Enums\MealPlan;
use App\Http\Controllers\Controller;
use App\Models\City;
use App\Models\GroupBooking;
use App\Services\Booking\GroupAllocationService;
use App\Services\Documents\DocumentService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\StreamedResponse;
use App\Support\Phone;

/**
 * Espace structure : missions de groupe (CDC 4.2).
 */
class GroupBookingController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        // Suivi des missions en cours et passées, dépenses par mission (CDC 4.2.7)
        return response()->json(
            $this->missions($request)->with('city:id,name')->withCount('members')->latest('start_date')->get()
        );
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'title' => ['required', 'string', 'max:200'],
            'city' => ['required', 'exists:cities,slug'],
            'start_date' => ['required', 'date', 'after_or_equal:today'],
            'end_date' => ['required', 'date', 'after:start_date'],
            'rooms_count' => ['required', 'integer', 'min:1', 'max:200'],
            'meal_plans' => ['nullable', 'array'],
            'meal_plans.*' => [Rule::enum(MealPlan::class)],
            'members' => ['required', 'array', 'min:1'],
            'members.*.name' => ['required', 'string', 'max:120'],
            'members.*.phone' => ['required', Phone::RULE],
            'members.*.job_title' => ['nullable', 'string', 'max:120'],
        ]);

        $mission = GroupBooking::create([
            'structure_id' => $request->user()->structure_id,
            'manager_id' => $request->user()->id,
            'city_id' => City::where('slug', $data['city'])->value('id'),
            'title' => $data['title'],
            'start_date' => $data['start_date'],
            'end_date' => $data['end_date'],
            'agents_count' => count($data['members']),
            'rooms_count' => $data['rooms_count'],
            'meal_plans' => $data['meal_plans'] ?? [],
            'status' => GroupBookingStatus::Draft,
        ]);
        $mission->members()->createMany($data['members']);

        return response()->json($mission->load('members'), 201);
    }

    public function show(Request $request, int $id): JsonResponse
    {
        return response()->json(
            $this->missions($request)->with('city', 'members.booking.partner', 'bookings.partner', 'orders.items', 'documents', 'payments')->findOrFail($id)
        );
    }

    /** Proposition de répartition dans les hôtels disponibles. */
    public function proposal(Request $request, int $id, GroupAllocationService $allocation): JsonResponse
    {
        return response()->json(['plan' => $allocation->propose($this->missions($request)->findOrFail($id))]);
    }

    /** Validation de la répartition par le gestionnaire. */
    public function allocate(Request $request, int $id, GroupAllocationService $allocation): JsonResponse
    {
        $mission = $this->missions($request)->whereIn('status', [GroupBookingStatus::Draft, GroupBookingStatus::Quoted, GroupBookingStatus::Allocated])->findOrFail($id);
        $data = $request->validate([
            'plan' => ['required', 'array', 'min:1'],
            'plan.*.room_type_id' => ['required', 'exists:room_types,id'],
            'plan.*.rooms' => ['required', 'integer', 'min:1'],
            'assignments' => ['nullable', 'array'],
        ]);

        return response()->json($allocation->allocate($mission, $data['plan'], $data['assignments'] ?? []));
    }

    public function quote(Request $request, int $id, DocumentService $documents): StreamedResponse
    {
        $mission = $this->missions($request)->where('status', '!=', GroupBookingStatus::Draft)->findOrFail($id);
        $doc = $documents->quoteFor($mission);
        $mission->update(['status' => $mission->status === GroupBookingStatus::Allocated ? GroupBookingStatus::Allocated : GroupBookingStatus::Quoted]);

        return Storage::download($doc->pdf_path, "{$doc->number}.pdf");
    }

    private function missions(Request $request)
    {
        return GroupBooking::where('structure_id', $request->user()->structure_id);
    }
}
