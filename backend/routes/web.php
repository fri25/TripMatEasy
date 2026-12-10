<?php

use App\Http\Controllers\PartnerLinkController;

use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    return view('welcome');
});

// Liens signés envoyés aux partenaires par WhatsApp / SMS (GET : page, POST : action)
Route::middleware('signed')->prefix('p')->group(function () {
    Route::match(['get', 'post'], 'reservation/{booking}', [PartnerLinkController::class, 'booking'])->name('partner.booking.confirm');
    Route::match(['get', 'post'], 'mission/{mission}/{partner}', [PartnerLinkController::class, 'group'])->name('partner.group.confirm');
    Route::match(['get', 'post'], 'commande/{order}', [PartnerLinkController::class, 'order'])->name('partner.order.advance');
});
