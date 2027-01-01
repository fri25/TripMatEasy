<?php

use App\Http\Controllers\Api\Admin\AdminController;
use App\Http\Controllers\Api\Admin\FestivalController;
use App\Http\Controllers\Api\Admin\FieldSignupController;
use App\Http\Controllers\Api\Admin\LandmarkController;
use App\Http\Controllers\Api\Admin\PartnerPhotoController;
use App\Http\Controllers\Api\Admin\PartnerProfileController;
use App\Http\Controllers\Api\Admin\TodoController;
use App\Http\Controllers\Api\Agent\BookingController;
use App\Http\Controllers\Api\Agent\DocumentController;
use App\Http\Controllers\Api\Agent\OrderController;
use App\Http\Controllers\Api\Agent\PaymentController;
use App\Http\Controllers\Api\Agent\ReviewController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CatalogController;
use App\Http\Controllers\Api\CityGuideController;
use App\Http\Controllers\Api\NearbyController;
use App\Http\Controllers\Api\Partner\ActivityController;
use App\Http\Controllers\Api\Partner\PhotoController;
use App\Http\Controllers\Api\Partner\ProfileController;
use App\Http\Controllers\Api\Structure\GroupBookingController;
use App\Http\Controllers\Api\WebhookController;
use App\Http\Controllers\Api\WhatsAppWebhookController;
use Illuminate\Support\Facades\Route;

/*
| API unique servant les trois interfaces (agent, partenaire, back-office) et l'espace
| structure (CDC 7). Préfixe /api, authentification par jeton Sanctum.
*/

Route::prefix('v1')->group(function () {

    // --- Public ---------------------------------------------------------------
    Route::get('auth/options', [AuthController::class, 'options']);
    Route::post('auth/otp', [AuthController::class, 'requestOtp'])->middleware('throttle:otp');
    Route::post('auth/verify', [AuthController::class, 'verifyOtp'])->middleware('throttle:otp-verify');

    Route::get('payment-options', [PaymentController::class, 'options']);
    Route::get('cities', [CatalogController::class, 'cities']);
    Route::get('hotels', [CatalogController::class, 'hotels']);
    Route::get('eateries', [CatalogController::class, 'eateries']);
    Route::get('partners/{partner:slug}', [CatalogController::class, 'show']);
    // Guide d'évènement (page /vodun-days) : établissements et distances à pied
    Route::get('cities/{city}/guide', [CityGuideController::class, 'show']);
    // Vodun Days : vendeurs de repas autour du client, triés par distance
    Route::get('nearby', [NearbyController::class, 'index'])->middleware('throttle:60,1');
    Route::get('cities/{city}/zones', [NearbyController::class, 'zones']);

    // Webhook de l'agrégateur : authentifié par signature (CDC 5.4)
    Route::post('webhooks/payments', [WebhookController::class, 'payment'])->name('webhooks.payments');

    // Réponses des partenaires sur WhatsApp (boutons, « OK »), signées par Meta
    Route::get('webhooks/whatsapp', [WhatsAppWebhookController::class, 'verify']);
    Route::post('webhooks/whatsapp', [WhatsAppWebhookController::class, 'receive']);

    // --- Authentifié ----------------------------------------------------------
    Route::middleware('auth:sanctum')->group(function () {
        Route::get('me', [AuthController::class, 'me']);
        Route::put('me', [AuthController::class, 'updateProfile']);
        Route::post('auth/logout', [AuthController::class, 'logout']);

        // Agent (et tout utilisateur qui réserve pour lui-même)
        Route::apiResource('bookings', BookingController::class)->only(['index', 'store', 'show']);
        Route::get('orders/fees', [OrderController::class, 'fees']);
        Route::apiResource('orders', OrderController::class)->only(['index', 'store', 'show']);
        Route::post('orders/{order}/cancel', [OrderController::class, 'cancel']);
        Route::get('payment-methods', [PaymentController::class, 'methods']);
        Route::post('payments', [PaymentController::class, 'store']);
        Route::get('payments/{payment:reference}', [PaymentController::class, 'show']);
        Route::post('reviews', [ReviewController::class, 'store']);
        Route::get('documents', [DocumentController::class, 'index']);
        Route::get('documents/export', [DocumentController::class, 'export']);
        Route::get('documents/{number}', [DocumentController::class, 'download']);

        // Gestionnaire de structure : missions de groupe
        Route::middleware('role:structure_manager')->prefix('structure')->group(function () {
            Route::get('missions', [GroupBookingController::class, 'index']);
            Route::post('missions', [GroupBookingController::class, 'store']);
            Route::get('missions/{id}', [GroupBookingController::class, 'show']);
            Route::get('missions/{id}/proposal', [GroupBookingController::class, 'proposal']);
            Route::post('missions/{id}/allocate', [GroupBookingController::class, 'allocate']);
            Route::get('missions/{id}/quote', [GroupBookingController::class, 'quote']);
        });

        // Partenaire : hôtel, restaurant, maquis
        Route::middleware('role:partner')->prefix('partner')->group(function () {
            Route::get('establishments', [ProfileController::class, 'establishments']);
            Route::get('profile', [ProfileController::class, 'show']);
            Route::put('profile', [ProfileController::class, 'update']);
            Route::post('room-types', [ProfileController::class, 'upsertRoomType']);
            Route::put('room-types/{roomType}', [ProfileController::class, 'upsertRoomType']);
            Route::get('room-types/{roomType}/availability', [ProfileController::class, 'availability']);
            Route::put('room-types/{roomType}/availability', [ProfileController::class, 'setAvailability']);
            Route::get('photos', [PhotoController::class, 'index']);
            Route::post('photos', [PhotoController::class, 'store']);
            Route::put('photos/{photo}/cover', [PhotoController::class, 'cover'])->whereNumber('photo');
            Route::delete('photos/{photo}', [PhotoController::class, 'destroy'])->whereNumber('photo');
            Route::post('menu-categories', [ProfileController::class, 'storeMenuCategory']);
            Route::post('menu-items', [ProfileController::class, 'upsertMenuItem']);
            Route::put('menu-items/{menuItem}', [ProfileController::class, 'upsertMenuItem']);

            Route::get('bookings', [ActivityController::class, 'bookings']);
            Route::post('bookings/{booking}/confirm', [ActivityController::class, 'confirmBooking']);
            Route::post('bookings/{booking}/check-in', [ActivityController::class, 'checkIn']);
            Route::get('orders', [ActivityController::class, 'orders']);
            Route::put('orders/{order}/status', [ActivityController::class, 'updateOrderStatus']);
            Route::get('payouts', [ActivityController::class, 'payouts']);
        });

        // Back-office administrateur
        Route::middleware('role:admin')->prefix('admin')->group(function () {
            Route::get('stats', [AdminController::class, 'stats']);
            Route::get('partners', [AdminController::class, 'partners']);
            Route::post('partners', [AdminController::class, 'storePartner']);
            // Vodun Days : inscription d'un vendeur sur le terrain (GPS du téléphone de l'agent)
            Route::post('vendors/field-signup', [FieldSignupController::class, 'store']);
            // Fiche complétée par l'équipe à la place du gérant (en-tête X-Partner-Id)
            Route::get('profile', [PartnerProfileController::class, 'show']);
            Route::put('profile', [PartnerProfileController::class, 'update']);
            Route::post('menu-categories', [PartnerProfileController::class, 'storeMenuCategory']);
            Route::post('menu-items', [PartnerProfileController::class, 'upsertMenuItem']);
            Route::put('menu-items/{menuItem}', [PartnerProfileController::class, 'upsertMenuItem']);
            Route::get('photos', [PartnerPhotoController::class, 'index']);
            Route::post('photos', [PartnerPhotoController::class, 'store']);
            Route::put('photos/{photo}/cover', [PartnerPhotoController::class, 'cover'])->whereNumber('photo');
            Route::delete('photos/{photo}', [PartnerPhotoController::class, 'destroy'])->whereNumber('photo');
            Route::delete('partners/{partner}', [AdminController::class, 'deletePartner']);
            Route::put('partners/{partner}/status', [AdminController::class, 'setPartnerStatus']);
            Route::put('partners/{partner}/owner', [AdminController::class, 'assignOwner']);
            Route::put('partners/{partner}/commission', [AdminController::class, 'setPartnerCommission']);
            Route::get('payments', [AdminController::class, 'payments']);
            Route::get('payouts', [AdminController::class, 'payouts']);
            Route::post('payouts/{payout}/retry', [AdminController::class, 'retryPayout']);
            Route::put('bookings/{booking}/dispute', [AdminController::class, 'dispute']);
            Route::apiResource('landmarks', LandmarkController::class)->except('show');
            // Bloc « À traiter » du tableau de bord
            Route::get('todo', [TodoController::class, 'index']);
            // Tableau de bord du festival, jour par jour
            Route::get('festival', [FestivalController::class, 'index']);
            Route::put('payments/{payment}/refunded', [TodoController::class, 'markRefunded']);
            Route::get('cities', [AdminController::class, 'cities']);
            Route::get('settings', [AdminController::class, 'settings']);
            Route::put('settings', [AdminController::class, 'updateSettings']);
            Route::get('reviews', [AdminController::class, 'reviews']);
            Route::put('reviews/{review}', [AdminController::class, 'moderateReview']);
        });
    });
});
