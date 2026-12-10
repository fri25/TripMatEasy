<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>{{ $title }} · Mission&amp;Séjour</title>
{{-- Page autonome, sans JS ni police externe : quelques Ko, utilisable en 2G --}}
<style>
  body{margin:0;background:#F4EFE6;color:#1D1A16;font:16px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
  header{background:#14382B;color:#fff;padding:18px 20px}
  header b{display:block;font-size:13px;color:#BFD3C7;font-weight:600}
  main{max-width:460px;margin:0 auto;padding:16px}
  .card{background:#fff;border-radius:16px;padding:16px;margin-bottom:12px}
  h1{font-size:20px;margin:4px 0 0}
  dl{margin:0}dt{font-size:12px;color:#6B655C;margin-top:10px}dd{margin:2px 0 0;font-weight:600}
  .state{display:inline-block;background:#E2ECE6;color:#14382B;border-radius:10px;padding:4px 10px;font-size:13px;font-weight:600}
  .flash{background:#E2ECE6;color:#0E281F;border-radius:14px;padding:12px 14px;margin-bottom:12px;font-weight:600}
  button{width:100%;height:56px;border:0;border-radius:16px;background:#B5522B;color:#fff;font-size:17px;font-weight:700}
  p{color:#6B655C;font-size:13px}
</style>
</head>
<body>
<header><b>Mission&amp;Séjour · {{ $partner->name }}</b><h1>{{ $title }}</h1></header>
<main>
  @if($flash)<div class="flash">✓ {{ $flash }}</div>@endif
  <div class="card">
    <span class="state">{{ $state }}</span>
    <dl>
      @foreach($lines as $label => $value)<dt>{{ $label }}</dt><dd>{{ $value }}</dd>@endforeach
    </dl>
  </div>
  @if($action)
    <form method="post" action="{{ request()->fullUrl() }}">
      <button type="submit">{{ $action }}</button>
    </form>
  @endif
  <p>Vous pouvez aussi répondre OK au message WhatsApp. Une question : écrivez-nous sur WhatsApp.</p>
</main>
</body>
</html>
