<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Api\Partner\PhotoController;
use App\Models\Partner;
use Illuminate\Http\Request;

/** Photos ajoutées par l'équipe pour un établissement (en-tête X-Partner-Id), à la place du gérant. */
class PartnerPhotoController extends PhotoController
{
    protected function partner(Request $request): Partner
    {
        return Partner::findOrFail($request->header('X-Partner-Id'));
    }
}
