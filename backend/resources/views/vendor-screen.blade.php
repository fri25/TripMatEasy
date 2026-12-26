<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
{{-- Nouvelles commandes visibles sans toucher l'écran --}}
<meta http-equiv="refresh" content="30">
<title>Commandes · {{ $partner->name }} · Tripizi</title>
{{-- Page autonome, sans JS ni police externe : quelques Ko, utilisable en 2G et en plein soleil --}}
<style>
  body{margin:0;background:#F5F0E8;color:#16241E;font:17px/1.4 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
  header{background:#12362A;color:#fff;padding:14px 16px 16px}
  .bar{display:flex;align-items:center;gap:10px;justify-content:space-between}
  header h1{font-size:19px;margin:6px 0 0}
  .count{display:flex;gap:8px;margin-top:14px;flex-wrap:wrap}
  .count span{background:#0B2419;border-radius:14px;padding:8px 12px;font-size:15px;font-weight:700}
  .count b{font-size:26px;color:#F0B941;margin-right:4px}
  .count .r b{color:#9FE0BC}
  .upd{font-size:14px;color:#C9DBD1;margin-top:10px}
  main{max-width:560px;margin:0 auto;padding:12px}
  h2{font-size:18px;margin:20px 4px 10px;color:#12362A}
  h2 small{font-weight:600;color:#4F5853;font-size:15px}
  form{margin:0}
  .flash{background:#E2ECE6;color:#0B2419;border-radius:14px;padding:12px 14px;margin-bottom:10px;font-weight:700}
  .closed{background:#F6E2D6;color:#7A3418}
  .switch{border:0;border-radius:999px;padding:12px 18px;font-size:16px;font-weight:800;color:#fff;min-height:48px}
  .on{background:#1F5A45}.off{background:#9A4420}
  .order{background:#fff;border-radius:18px;padding:14px;margin-bottom:12px;border:4px solid transparent}
  .order.hl{border-color:#F0B941}
  .order.ready{background:#E2ECE6}
  .top{display:flex;justify-content:space-between;align-items:center;gap:8px}
  .code{font-size:44px;line-height:1;font-weight:900;letter-spacing:.02em}
  .st{font-size:15px;font-weight:800;border-radius:10px;padding:5px 10px;background:#F5F0E8}
  ul{margin:10px 0 6px;padding-left:22px;font-size:18px}
  li{margin-bottom:2px}
  .cash{background:#BF5A2C;color:#fff;border-radius:12px;padding:10px 12px;font-weight:900;font-size:18px;margin-top:8px}
  .paid{background:#E2ECE6;color:#12362A;border-radius:12px;padding:8px 12px;font-weight:700;font-size:15px;margin-top:8px}
  .act{width:100%;height:60px;border:0;border-radius:14px;color:#fff;font-size:20px;font-weight:800;margin-top:10px}
  .a-preparing{background:#BF5A2C}.a-ready{background:#1F5A45}.a-delivered{background:#12362A}
  .note{color:#4F5853;font-size:15px}
  .empty{background:#fff;border-radius:16px;padding:14px;color:#4F5853;font-size:16px}
  details{background:#fff;border-radius:16px;padding:12px 14px;margin-bottom:10px}
  summary{font-weight:800;font-size:17px;cursor:pointer;min-height:28px;display:flex;justify-content:space-between;align-items:center;list-style:none}
  summary::-webkit-details-marker{display:none}
  details[open] summary svg{transform:rotate(180deg)}
  .done-row{display:flex;justify-content:space-between;gap:10px;padding:8px 0;border-top:1px solid #EBE3D6;font-size:16px}
  .done-row b{font-size:18px}
  .help ol{margin:10px 0 4px;padding-left:22px;font-size:16px}
  .help li{margin-bottom:8px}
  .item{display:flex;justify-content:space-between;align-items:center;background:#fff;border-radius:14px;padding:10px 12px;margin-bottom:8px;gap:10px;font-size:17px}
  .item button{border:0;border-radius:12px;padding:10px 12px;font-weight:800;font-size:15px;min-width:120px;min-height:48px}
  .avail{background:#E2ECE6;color:#12362A}.out{background:#F6E2D6;color:#9A4420}
</style>
</head>
<body>
@php
  $todo = $orders->filter(fn ($o) => in_array($o->status->value, ['received', 'pay_on_site', 'preparing'], true));
  $ready = $orders->filter(fn ($o) => $o->status->value === 'ready');
  $finished = $orders->filter(fn ($o) => in_array($o->status->value, ['delivered', 'cancelled', 'refunded'], true));
  $now = now(config('platform.payouts.timezone'))->format('H\hi');
@endphp
<header>
  <div class="bar">
    <div>@include('partials.logo', ['height' => 22])<h1>{{ $partner->name }}</h1></div>
    <form method="post" action="{{ request()->fullUrl() }}">
      <input type="hidden" name="action" value="{{ $partner->is_open ? 'close' : 'open' }}">
      <button class="switch {{ $partner->is_open ? 'on' : 'off' }}" type="submit">@include('partials.icon', ['name' => $partner->is_open ? 'dot' : 'ring', 'size' => 16]) {{ $partner->is_open ? 'OUVERT' : 'FERMÉ' }}</button>
    </form>
  </div>
  <div class="count">
    <span><b>{{ $todo->count() }}</b>à préparer</span>
    <span class="r"><b>{{ $ready->count() }}</b>prêtes</span>
  </div>
  <div class="upd">Mis à jour à {{ $now }} · se met à jour toute seule toutes les 30 secondes</div>
</header>
<main>
  @if($flash)<div class="flash">@include('partials.icon', ['name' => 'check']) {{ $flash }}</div>@endif
  @unless($partner->is_open)<div class="flash closed">Vous êtes fermé : les clients ne vous voient pas. Touchez « FERMÉ » pour rouvrir.</div>@endunless

  {{-- Premier passage, ou journée sans commande : le mode d'emploi est ouvert --}}
  <details class="help" @if($orders->isEmpty()) open @endif>
    <summary>Comment ça marche @include('partials.icon', ['name' => 'chevron', 'size' => 20])</summary>
    <ol>
      <li><b>Une commande arrive</b> sur WhatsApp et ici, avec son numéro (ex. A-001) et les plats.</li>
      <li>Touchez <b>« En préparation »</b> quand vous commencez, puis <b>« Prête »</b> : le client reçoit un message et vient la chercher.</li>
      <li>Le client montre son numéro. S'il est écrit <b>« À ENCAISSER »</b>, il vous paie sur place. Touchez <b>« Récupérée »</b> quand il repart.</li>
      <li>Un plat manque ? Touchez <b>« Disponible »</b> en bas pour le passer en « Épuisé ». Vous fermez ? Touchez <b>« OUVERT »</b>.</li>
    </ol>
  </details>

  <h2>À préparer <small>({{ $todo->count() }})</small></h2>
  @forelse($todo as $order)
    @include('partials.vendor-order', ['step' => $next[$order->status->value] ?? null])
  @empty
    <p class="empty">Rien à préparer pour l'instant. Chaque nouvelle commande arrive aussi sur WhatsApp.</p>
  @endforelse

  <h2>Prêtes, le client arrive <small>({{ $ready->count() }})</small></h2>
  @forelse($ready as $order)
    @include('partials.vendor-order', ['step' => $next[$order->status->value] ?? null])
  @empty
    <p class="empty">Aucune commande prête en attente.</p>
  @endforelse

  @if($finished->isNotEmpty())
    <details>
      <summary>Terminées aujourd'hui ({{ $finished->count() }}) @include('partials.icon', ['name' => 'chevron', 'size' => 20])</summary>
      @foreach($finished as $order)
        <div class="done-row"><b>{{ $order->pickup_code ?? $order->reference }}</b><span>{{ $order->status_label }}</span></div>
      @endforeach
    </details>
  @endif

  <h2>Mes plats</h2>
  @foreach($items as $item)
    <div class="item">
      <span>{{ $item->name }} · {{ number_format($item->price, 0, ',', ' ') }} F</span>
      <form method="post" action="{{ request()->fullUrl() }}">
        <input type="hidden" name="action" value="item">
        <input type="hidden" name="item_id" value="{{ $item->id }}">
        <input type="hidden" name="available" value="{{ $item->is_available ? 0 : 1 }}">
        <button type="submit" class="{{ $item->is_available ? 'avail' : 'out' }}">@include('partials.icon', ['name' => $item->is_available ? 'check' : 'close', 'size' => 16]) {{ $item->is_available ? 'Disponible' : 'Épuisé' }}</button>
      </form>
    </div>
  @endforeach

  <p class="note">Lien personnel valable 24 h : ne le partagez pas. Un nouveau lien arrive avec chaque commande sur WhatsApp.</p>
</main>
</body>
</html>
