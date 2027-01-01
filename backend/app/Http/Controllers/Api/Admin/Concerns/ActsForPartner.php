<?php

namespace App\Http\Controllers\Api\Admin\Concerns;

use App\Models\Partner;
use Illuminate\Http\Request;

/** L'équipe agit à la place du gérant : n'importe quel établissement, choisi par X-Partner-Id. */
trait ActsForPartner
{
    protected function partner(Request $request): Partner
    {
        return Partner::findOrFail($request->header('X-Partner-Id'));
    }
}
