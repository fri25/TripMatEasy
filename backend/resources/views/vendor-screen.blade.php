<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
{{-- Nouvelles commandes visibles sans toucher l'écran --}}
<meta http-equiv="refresh" content="30">
<title>Commandes · {{ $partner->name }} · Tripizi</title>
{{-- Page autonome, sans JS ni police externe : quelques Ko, utilisable en 2G --}}
<style>
  body{margin:0;background:#F5F0E8;color:#16241E;font:16px/1.4 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
  header{background:#12362A;color:#fff;padding:14px 16px;display:flex;align-items:center;gap:10px;justify-content:space-between}
  header h1{font-size:18px;margin:0}
  main{max-width:520px;margin:0 auto;padding:12px}
  h2{font-size:15px;margin:18px 4px 8px;color:#66706A;text-transform:uppercase;letter-spacing:.04em}
  form{margin:0}
  .flash{background:#E2ECE6;color:#0B2419;border-radius:14px;padding:12px 14px;margin-bottom:10px;font-weight:600}
  .switch{border:0;border-radius:999px;padding:10px 16px;font-size:15px;font-weight:800;color:#fff}
  .on{background:#1F5A45}.off{background:#9A4420}
  .order{background:#fff;border-radius:16px;padding:12px 14px;margin-bottom:10px;border:3px solid transparent}
  .order.hl{border-color:#F2D22F}
  .order.ready{background:#E2ECE6}
  .order.done{opacity:.55}
  .top{display:flex;justify-content:space-between;align-items:baseline;gap:8px}
  .code{font-size:32px;font-weight:900;letter-spacing:.03em}
  .st{font-size:13px;font-weight:700;border-radius:10px;padding:3px 9px;background:#F5F0E8}
  ul{margin:6px 0;padding-left:20px}
  .pay{font-weight:700;font-size:14px}
  .cash{color:#BF5A2C}
  .act{width:100%;height:56px;border:0;border-radius:14px;color:#fff;font-size:18px;font-weight:800;margin-top:8px}
  .a-preparing{background:#BF5A2C}.a-ready{background:#1F5A45}.a-delivered{background:#12362A}
  .item{display:flex;justify-content:space-between;align-items:center;background:#fff;border-radius:12px;padding:10px 12px;margin-bottom:6px;gap:10px}
  .item button{border:0;border-radius:10px;padding:9px 12px;font-weight:700;font-size:14px;min-width:110px}
  .avail{background:#E2ECE6;color:#12362A}.out{background:#F6E2D6;color:#9A4420}
  p.note{color:#66706A;font-size:13px}
</style>
</head>
<body>
<header>
  <div>@include('partials.logo', ['height' => 22])<h1 style="margin-top:6px">{{ $partner->name }}</h1></div>
  <form method="post" action="{{ request()->fullUrl() }}">
    <input type="hidden" name="action" value="{{ $partner->is_open ? 'close' : 'open' }}">
    <button class="switch {{ $partner->is_open ? 'on' : 'off' }}" type="submit">{{ $partner->is_open ? '● OUVERT' : '○ FERMÉ' }}</button>
  </form>
</header>
<main>
  @if($flash)<div class="flash">✓ {{ $flash }}</div>@endif
  @unless($partner->is_open)<div class="flash" style="background:#F6E2D6;color:#9A4420">Vous êtes fermé : les clients ne vous voient pas. Touchez « FERMÉ » pour rouvrir.</div>@endunless

  <h2>Commandes du jour ({{ $orders->count() }})</h2>
  @forelse($orders as $order)
    @php
      $step = $next[$order->status->value] ?? null;
      $final = in_array($order->status->value, ['delivered', 'cancelled', 'refunded'], true);
    @endphp
    <div class="order {{ $order->id === $highlight ? 'hl' : '' }} {{ $order->status->value === 'ready' ? 'ready' : '' }} {{ $final ? 'done' : '' }}" id="c{{ $order->id }}">
      <div class="top">
        <span class="code">{{ $order->pickup_code ?? $order->reference }}</span>
        <span class="st">{{ $order->status_label }}</span>
      </div>
      <ul>@foreach($order->items as $i)<li>{{ $i->quantity }} × {{ $i->name }}</li>@endforeach</ul>
      @if($order->note)<p class="note">Note : {{ $order->note }}</p>@endif
      @if($order->payment_mode->value === 'on_site')
        <div class="pay cash">À ENCAISSER : {{ number_format($order->total_amount, 0, ',', ' ') }} FCFA</div>
      @else
        <div class="pay">Déjà payée en ligne ({{ number_format($order->subtotal + $order->delivery_fee, 0, ',', ' ') }} FCFA pour vous)</div>
      @endif
      @if($step && ! $final)
        <form method="post" action="{{ request()->fullUrl() }}">
          <input type="hidden" name="action" value="advance">
          <input type="hidden" name="order_id" value="{{ $order->id }}">
          <button class="act a-{{ $step->value }}" type="submit">{{ $step->value === 'delivered' ? ($order->fulfillment->value === 'delivery' ? 'Livrée' : 'Récupérée') : $step->label() }}</button>
        </form>
      @endif
    </div>
  @empty
    <p class="note">Aucune commande pour l'instant. La page se met à jour toute seule ; chaque nouvelle commande arrive aussi sur WhatsApp.</p>
  @endforelse

  <h2>Mes plats</h2>
  @foreach($items as $item)
    <div class="item">
      <span>{{ $item->name }} · {{ number_format($item->price, 0, ',', ' ') }} F</span>
      <form method="post" action="{{ request()->fullUrl() }}">
        <input type="hidden" name="action" value="item">
        <input type="hidden" name="item_id" value="{{ $item->id }}">
        <input type="hidden" name="available" value="{{ $item->is_available ? 0 : 1 }}">
        <button type="submit" class="{{ $item->is_available ? 'avail' : 'out' }}">{{ $item->is_available ? '✓ Disponible' : '✕ Épuisé' }}</button>
      </form>
    </div>
  @endforeach

  <p class="note">Lien personnel valable 24 h : ne le partagez pas. Un nouveau lien arrive avec chaque commande sur WhatsApp.</p>
</main>
</body>
</html>
