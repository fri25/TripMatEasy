<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Mail\PlatformMessage;
use App\Models\NotificationLog;
use App\Models\Partner;
use App\Models\User;
use App\Services\Auth\LoginEmail;
use App\Services\Notifications\Message;
use App\Services\Notifications\NotificationService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

/** SMS_DRIVER=mail : le code prouve l'adresse e-mail, pas le numéro. */
class EmailLoginTest extends TestCase
{
    use RefreshDatabase;

    private const PHONE = '+2290191112233';

    protected function setUp(): void
    {
        parent::setUp();
        config(['services.sms.driver' => 'mail', 'platform.admin' => ['phone' => '0190000099', 'email' => 'chef@tripizi.test', 'name' => 'Chef'], 'platform.admin_alert_email' => 'equipe@tripizi.test']);
        $this->app->forgetInstance(NotificationService::class);
        Mail::fake();
    }

    private function ask(string $phone, string $email)
    {
        return $this->postJson('/api/v1/auth/otp', compact('phone', 'email'));
    }

    private function lastCode(): string
    {
        return Mail::sent(PlatformMessage::class)->last()->notice->params[0];
    }

    private function login(string $phone, string $email)
    {
        $this->ask($phone, $email)->assertOk();

        return $this->postJson('/api/v1/auth/verify', ['phone' => $phone, 'email' => $email, 'code' => $this->lastCode()]);
    }

    public function test_a_new_client_logs_in_with_phone_and_email(): void
    {
        $this->getJson('/api/v1/auth/options')->assertExactJson(['email' => true]);
        $this->postJson('/api/v1/auth/otp', ['phone' => self::PHONE])->assertJsonValidationErrors('email');

        $this->login(self::PHONE, 'Awa@Mail.test')->assertOk()->assertJsonStructure(['token']);

        Mail::assertSent(PlatformMessage::class, fn ($m) => $m->hasTo('awa@mail.test') && str_contains($m->render(), $m->notice->params[0]));
        $user = User::sole();
        $this->assertSame(['awa@mail.test', UserRole::Agent, null], [$user->email, $user->role, $user->phone_verified_at]);
        $this->login(self::PHONE, 'awa@mail.test')->assertOk();
        $this->assertSame(1, User::count());
    }

    public function test_nobody_opens_the_account_of_someone_else(): void
    {
        $this->login(self::PHONE, 'awa@mail.test')->assertOk();
        User::create(['phone' => '+2290191112244', 'role' => UserRole::Partner]);

        $this->ask(self::PHONE, 'voleur@mail.test')->assertJsonValidationErrors('email');
        $this->ask('+2290191112244', 'voleur@mail.test')->assertJsonValidationErrors('email');
        $this->ask('+2290191112255', 'awa@mail.test')->assertJsonValidationErrors('email');
    }

    public function test_a_code_is_worth_nothing_for_another_address(): void
    {
        $this->ask(self::PHONE, 'voleur@mail.test')->assertOk();

        $this->postJson('/api/v1/auth/verify', ['phone' => self::PHONE, 'email' => 'awa@mail.test', 'code' => $this->lastCode()])->assertJsonValidationErrors('code');
        $this->assertSame(0, User::count());
    }

    public function test_the_admin_number_only_opens_with_the_admin_address(): void
    {
        $this->ask('+2290190000099', 'voleur@mail.test')->assertJsonValidationErrors('email');

        $this->login('+2290190000099', 'chef@tripizi.test')->assertOk();
        $this->assertSame(UserRole::Admin, User::sole()->role);
    }

    public function test_the_admin_can_log_in_after_trying_the_site_as_a_client(): void
    {
        $this->login(self::PHONE, 'chef@tripizi.test')->assertOk();

        $this->login('+2290190000099', 'chef@tripizi.test')->assertOk();
        $this->assertSame('+2290190000099', User::where('email', 'chef@tripizi.test')->sole()->phone);
    }

    public function test_without_an_admin_address_the_admin_number_stays_closed(): void
    {
        config(['platform.admin.email' => null]);

        $this->ask('+2290190000099', 'voleur@mail.test')->assertJsonValidationErrors('email');
    }

    public function test_an_account_opened_by_someone_else_is_closed_before_becoming_a_vendor(): void
    {
        $this->login(self::PHONE, 'voleur@mail.test')->assertOk();
        $this->assertSame(1, User::sole()->tokens()->count());

        $owner = LoginEmail::owner('Maman Awa', self::PHONE, 'awa@mail.test');

        $this->assertSame([0, 'awa@mail.test', UserRole::Partner], [$owner->tokens()->count(), $owner->fresh()->email, $owner->fresh()->role]);
        $this->ask(self::PHONE, 'voleur@mail.test')->assertJsonValidationErrors('email');
        $this->login(self::PHONE, 'awa@mail.test')->assertOk();
    }

    public function test_the_login_address_cannot_be_changed_from_the_profile(): void
    {
        $token = $this->login(self::PHONE, 'awa@mail.test')->json('token');

        $this->withToken($token)->putJson('/api/v1/me', ['name' => 'Awa', 'email' => 'autre@mail.test'])->assertOk();
        $this->assertSame('awa@mail.test', User::sole()->email);
    }

    public function test_a_vendor_order_goes_to_the_vendor_or_else_to_the_team(): void
    {
        $this->seed();
        Mail::fake();
        $partner = Partner::with('owner')->firstOrFail();
        $partner->owner->update(['email' => 'vendeur@mail.test']);
        $notice = fn () => app(NotificationService::class)->send($partner->whatsapp, Message::make('vendor_new_order', 'Nouvelle commande A-001', $partner, link: 'https://tripizi229.com/p/vendeur/1?signature=a'));

        $notice();
        Mail::assertSent(PlatformMessage::class, fn ($m) => $m->hasTo('vendeur@mail.test') && str_contains($m->render(), 'signature=a'));

        $partner->owner->update(['email' => null]);
        $notice();
        Mail::assertSent(PlatformMessage::class, fn ($m) => $m->hasTo('equipe@tripizi.test') && str_contains($m->render(), $partner->whatsapp));
        $this->assertSame(['sent', 'sent'], NotificationLog::where('channel', 'email')->pluck('status')->all());
    }

    public function test_a_message_without_address_is_noted_and_blocks_nothing(): void
    {
        app(NotificationService::class)->send(self::PHONE, new Message('group_member_allocated', 'Vous logez à Ouidah.'));

        Mail::assertNothingSent();
        $this->assertSame('failed', NotificationLog::sole()->status);
    }
}
