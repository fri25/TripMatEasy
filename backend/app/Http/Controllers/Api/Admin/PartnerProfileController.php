<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Api\Admin\Concerns\ActsForPartner;
use App\Http\Controllers\Api\Partner\ProfileController;

/** Plats et position GPS saisis par l'équipe à la place du gérant. */
class PartnerProfileController extends ProfileController
{
    use ActsForPartner;
}
