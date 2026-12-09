# Sons de batterie ajoutés

Ces sons viennent de deux banques libres de droit, publiées sous licence **CC0 1.0** (domaine public, usage commercial permis, aucune attribution obligatoire) :

- **Swirly Drums** (v1.1.04) : `LICENSE-Swirly-CC0.txt`
- **Unruly Drums** (v1.1.00) : `LICENSE-Unruly-CC0.txt`

Chaque fichier est un seul coup, converti en mp3 mono, normalisé et coupé court pour rester léger (environ 150 Ko en tout).

| Fichier | Source |
|---|---|
| `ride.mp3` | Swirly, ride (déjà utilisée par la batterie « Batterie » pour le son `ding`) |
| `rimshot.mp3` | Swirly, caisse claire sur le cercle (cerclage) |
| `caisse-douce.mp3` | Swirly, caisse claire frappée doucement |
| `china.mp3`, `splash.mp3` | Swirly, cymbales |
| `charley-ouvert.mp3`, `charley-pied.mp3` | Swirly, charleston ouvert et pédale |
| `cajon.mp3`, `djembe.mp3`, `darbouka.mp3`, `bongo-aigu.mp3`, `bongo-grave.mp3` | Swirly, percussions |
| `cowbell.mp3` | Swirly, cloche de vache |
| `woodblock-aigu.mp3`, `woodblock-grave.mp3` | Unruly, woodblock |

La batterie « Batterie » de l'appli (intégrée à `index.html`, `window.__KIT`) utilise aussi ces banques :
grosse caisse Unruly (kick 20", micros dedans et dehors mélangés), caisse claire Swirly (timbre dessus et dessous),
toms Swirly (très aigu, médium grave, basse), charleston fermé et ouvert, crash, ride et splash Swirly.

Seules la ride et la batterie principale sont branchées pour l'instant. Les autres sont prêtes pour une prochaine version (rimshot, cerclage, accessoires).

## Sons par zone

`zones/ride/` : ride 20" d'**Unruly Drums** (v1.1.00, licence CC0, `LICENSE-Unruly-CC0.txt`), micro de près,
fichiers `ride_bow` (corps), `ride_bell` (cloche) et `ride_edge` (bord).

Nom : `ride-<zone>-<intensité>-<prise>.mp3`. Intensités : `v1` faible, `v2` moyenne, `v3` forte
(couches 2, 5 et 8 sur 8 pour le corps ; 2, 4 et 6 sur 6 pour la cloche et le bord). Prises : `a` et `b` (rr1, rr2).

Mono, 44,1 kHz, 2,5 s avec un fondu de sortie de 0,5 s. Le coup le plus fort de chaque zone est à −3 dBFS de crête,
et l'écart entre les intensités est gardé tel qu'enregistré. Ces sons ne sont pas encore branchés dans l'appli.
