<?php

namespace App\Models;

use App\Enums\NotificationChannel;
use Illuminate\Database\Eloquent\Model;

class NotificationLog extends Model
{
    protected $fillable = ['channel', 'to', 'template', 'notifiable_type', 'notifiable_id', 'body', 'status', 'provider_message_id', 'error'];

    protected function casts(): array
    {
        return ['channel' => NotificationChannel::class];
    }
}
