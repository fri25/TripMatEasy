<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<style>
  body { font-family: DejaVu Sans, sans-serif; font-size: 11px; color: #16241E; }
  h1 { font-size: 18px; color: #12362A; margin: 0 0 4px; }
  .muted { color: #66706A; }
  table { width: 100%; border-collapse: collapse; margin-top: 16px; }
  th, td { padding: 6px 8px; border-bottom: 1px solid #EBE3D6; text-align: left; }
  th { background: #F5F0E8; }
  .right { text-align: right; }
  .total { font-size: 14px; font-weight: bold; }
  .brand { height: 44px; margin-bottom: 10px; }
</style>
</head>
<body>
  <img class="brand" src="data:image/svg+xml;base64,{{ base64_encode(file_get_contents(public_path('brand/tripizi.svg'))) }}" alt="Tripizi">
  <h1>@yield('title') n° {{ $document->number }}</h1>
  <div class="muted">Émis le {{ $document->issued_at->format('d/m/Y à H:i') }}</div>
  @yield('content')
  <p class="muted" style="margin-top:32px">Document généré automatiquement par la plateforme Tripizi. Montants en FCFA.</p>
</body>
</html>
