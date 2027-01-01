<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Api\Admin\Concerns\ActsForPartner;
use App\Http\Controllers\Api\Partner\PhotoController;

/** Photos ajoutées par l'équipe à la place du gérant. */
class PartnerPhotoController extends PhotoController
{
    use ActsForPartner;
}
