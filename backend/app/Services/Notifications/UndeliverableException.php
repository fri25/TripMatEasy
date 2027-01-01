<?php

namespace App\Services\Notifications;

use RuntimeException;

/** Aucune adresse connue pour ce destinataire : réessayer n'y changera rien. */
class UndeliverableException extends RuntimeException {}
