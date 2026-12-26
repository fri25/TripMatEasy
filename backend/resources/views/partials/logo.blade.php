{{-- Logo officiel Tripizi : $tone = light (blanc, fond sombre) ou dark (vert et terre cuite).
     Fichier à part plutôt que SVG inline : le navigateur le garde en cache, l'écran vendeur se recharge toutes les 30 s. --}}
<img src="/brand/{{ ($tone ?? 'light') === 'light' ? 'tripizi-clair' : 'tripizi' }}.svg" alt="Tripizi" width="{{ round(($height ?? 26) * 462 / 229.77) }}" height="{{ $height ?? 26 }}" style="display:block">
