<?php

namespace Tests\Unit;

use App\Services\Notifications\Channels\BrevoSmsChannel;
use App\Services\Notifications\Message;
use Illuminate\Http\Client\RequestException;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class BrevoSmsChannelTest extends TestCase
{
    private function channel(): BrevoSmsChannel
    {
        return new BrevoSmsChannel(['api_key' => 'xkeysib-test', 'endpoint' => null, 'sender' => 'Tripizi']);
    }

    public function test_sends_transactional_sms_in_brevo_format(): void
    {
        Http::fake(['api.brevo.com/*' => Http::response(['messageId' => 1511882900176220], 201)]);

        $id = $this->channel()->send('+2290197000000', new Message('otp', 'Votre code : 123456', link: 'https://tripmateasy.eflex.app/x'));

        $this->assertSame('1511882900176220', $id);
        Http::assertSent(fn ($request) => $request->url() === BrevoSmsChannel::ENDPOINT
            && $request->hasHeader('api-key', 'xkeysib-test')
            && $request->data() === [
                'sender' => 'Tripizi',
                'recipient' => '2290197000000',
                'content' => "Votre code : 123456\nhttps://tripmateasy.eflex.app/x",
            ]);
    }

    public function test_brevo_error_is_thrown_so_the_service_can_log_the_failure(): void
    {
        Http::fake(['api.brevo.com/*' => Http::response(['code' => 'not_enough_credits'], 402)]);

        $this->expectException(RequestException::class);
        $this->channel()->send('+2290197000000', new Message('otp', 'x'));
    }
}
