<?php

use App\Http\Controllers\PartnerLinkController;
use App\Http\Controllers\VendorScreenController;
use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    return view('welcome');
});

// Liens signés envoyés aux partenaires par WhatsApp / SMS (GET : page, POST : action)
Route::middleware('signed')->prefix('p')->group(function () {
    Route::match(['get', 'post'], 'reservation/{booking}', [PartnerLinkController::class, 'booking'])->name('partner.booking.confirm');
    Route::match(['get', 'post'], 'mission/{mission}/{partner}', [PartnerLinkController::class, 'group'])->name('partner.group.confirm');
    Route::match(['get', 'post'], 'commande/{order}', [PartnerLinkController::class, 'order'])->name('partner.order.advance');
    // Écran vendeur (Vodun Days) : commandes du jour, Ouvert / Fermé, plats épuisés. Lien 24 h.
    Route::get('vendeur/{partner}', [VendorScreenController::class, 'show'])->name('vendor.screen');
    Route::post('vendeur/{partner}', [VendorScreenController::class, 'act'])->name('vendor.screen.act');
});
