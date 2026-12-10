<?php

namespace App\Http\Controllers\Api\Partner;

use App\Http\Controllers\Controller;
use App\Models\Partner;
use Illuminate\Http\Request;

abstract class PartnerController extends Controller
{
    /** Établissement du partenaire connecté (un propriétaire peut en avoir plusieurs). */
    protected function partner(Request $request): Partner
    {
        $id = $request->integer('partner_id') ?: $request->header('X-Partner-Id');

        return $request->user()->partners()
            ->when($id, fn ($q) => $q->whereKey($id))
            ->firstOrFail();
    }
}
