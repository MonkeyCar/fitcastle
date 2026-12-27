# FitCastle 🏰

**Fitness trifft Aufbauspiel:** Echter Sport liefert Rohstoffe (Holz, Erz,
Nahrung, Wasser, Energie), mit denen du eine Fantasy-Siedlung auf einer
isometrischen Karte vom Lager über Dorf und Stadt bis zur Hauptstadt aufbaust.
Web-Prototyp – Android/iOS folgen.

**Fitness meets city-building:** Real sport earns resources (wood, ore, food,
water, energy) to grow a fantasy settlement on an isometric map from camp to
capital. Web prototype – Android/iOS to follow.

## Lokal starten / Run locally

Kein Build-Schritt nötig (reines HTML/CSS/JS). Wegen ES-Modulen über einen
statischen Server öffnen, nicht per `file://`:

```bash
python3 -m http.server 8000
# oder: npm start
```

Dann http://localhost:8000 öffnen. Auf GitHub Pages läuft die App direkt aus
dem Repo-Root (Settings → Pages → Branch `main`, Ordner `/`).

Tests (Node ≥ 18, keine Abhängigkeiten):

```bash
npm test
```

## Spielmechanik / Game mechanics

- **Rohstoffe direkt, keine Zwischenwährung.** Jede Sportart gibt ein
  Mindestset aller Rohstoffe plus einen Schwerpunkt (Klettern → Erz,
  Schwimmen → Wasser, Wandern → Holz + Nahrung, …). 12 Sportarten.
- **Belohnungsformel:** Ertrag/Min (Sportart) × aktive Minuten ×
  Intensitätsfaktor (locker 0,8 · moderat 1,0 · intensiv 1,35 ·
  Spitzenbereich 1,7). Ab 10 Min +10 % Abschlussbonus. Nach 90 Min zählt
  jede weitere Minute nur zu 35 % (gegen Übertraining). Tageslimit:
  420 Rohstoffe. Die Formel steht auch transparent in der App.
- **Bauen:** 17 Gebäude mit Voraussetzungen (z. B. Holzfällerlager →
  Sägewerk → Schreinerei, Mine → Schmiede → Waffenkammer, Windmühle →
  Magierturm, Burg als Endgame), je 3 Stufen mit sichtbarer Veränderung
  auf der Karte. Gebäude produzieren täglich Rohstoffe.
- **Langzeitmotivation:** XP + Level, Siedlungsstufen
  (Lager → Dorf → Stadt → Hauptstadt), täglicher Login-Bonus,
  Aktivitäts-Streak, freischaltbare Karten-Skins (Herbstwald, Winterreich,
  Königspurpur).
- **Einstellungen:** Deutsch/Englisch, Tag-/Nachtmodus (nachts leuchten die
  Fenster), Fortschritt zurücksetzen. Spielstand in `localStorage`.

> ⚠️ **Simulation:** Im Web-Prototyp werden Dauer/Pace simuliert (inkl.
> Demo-Knopf „+10 Min“), die Belohnungsberechnung ist bereits echt. Echtes
> Tracking über Handy-Bewegungsdaten/GPS und Bluetooth-Wearables kommt mit
> der nativen App.

## Projektstruktur

```
index.html            App-Shell (Tabs: Karte, Bauen, Aktivität, Einstellungen)
css/styles.css        Styles, Tag/Nacht + Skins über CSS-Variablen
js/logic.js           Reine Spiellogik (Formel, Gebäude, Level) – ohne DOM
js/map.js             Isometrische SVG-Karte (handgezeichnet, animiert)
js/i18n.js            UI-Texte Deutsch/Englisch
js/app.js             State, localStorage, Rendering, Aktivitäts-Flow
tests/logic.test.mjs  Node-Tests für die Spiellogik
assets/icon.svg       App-Icon
manifest.webmanifest  PWA-Grundlage
```

## Roadmap

1. **Echtes Tracking:** GPS + Bewegungsdaten (Web: Geolocation/DeviceMotion
   als Zwischenschritt), Herzfrequenz/Pace statt Intensitäts-Auswahl.
2. **Android/iOS:** Capacitor-Wrapper um diese Web-App, dann Health Connect /
   HealthKit und Bluetooth-Wearables (BLE Heart Rate).
3. **Mehr Spiel:** Ausrüstung/Skins für Gebäude, Quests & Wochenziele,
   Freunde-/Clan-Vergleiche, saisonale Events, Sound.
4. **Balance & Anti-Cheat:** serverseitige Validierung der Aktivitäten,
   sobald es Accounts gibt.
