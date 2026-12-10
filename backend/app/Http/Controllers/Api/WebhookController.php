<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\Payments\WebhookProcessor;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Point d'entrée des notifications de paiement de l'agrégateur (CDC 5.3 et 5.4).
 */
class WebhookController extends Controller
{
    public function payment(Request $request, WebhookProcessor $processor): JsonResponse
    {
        return $processor->handle($request)
            ? response()->json(['received' => true])
            : response()->json(['error' => 'invalid signature'], 400);
    }
}
