<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<style>
  body { font-family: DejaVu Sans, sans-serif; font-size: 11px; color: #1D1A16; }
  h1 { font-size: 18px; color: #14382B; margin: 0 0 4px; }
  .muted { color: #6B655C; }
  table { width: 100%; border-collapse: collapse; margin-top: 16px; }
  th, td { padding: 6px 8px; border-bottom: 1px solid #EFE9DE; text-align: left; }
  th { background: #F4EFE6; }
  .right { text-align: right; }
  .total { font-size: 14px; font-weight: bold; }
  .brand { color: #B5522B; font-weight: bold; }
</style>
</head>
<body>
  <div class="brand">Mission&amp;Séjour</div>
  <h1>@yield('title') n° {{ $document->number }}</h1>
  <div class="muted">Émis le {{ $document->issued_at->format('d/m/Y à H:i') }}</div>
  @yield('content')
  <p class="muted" style="margin-top:32px">Document généré automatiquement par la plateforme Mission&amp;Séjour. Montants en FCFA.</p>
</body>
</html>
