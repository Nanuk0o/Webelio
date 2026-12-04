# MiniModelio – UML modellező

Telepítés nélkül fut: nyisd meg az `index.html`-t bármelyik böngészőben (Windows, Linux, macOS).

## Szerkezet

| Fájl | Szerep |
|---|---|
| `index.html` | felület váza (eszköztár, panelek) és a szkriptek betöltési sorrendje |
| `css/style.css` | stílusok, világos/sötét téma a `:root` változókban |
| `js/utils.js` | kis segédfüggvények |
| `js/config.js` | **itt bővíthető:** diagramtípusok, elemtípusok, méretek, kapcsolatstílusok |
| `js/state.js` | a modell (`S`), undo/redo, törlés, elem/kapcsolat létrehozása |
| `js/sample.js` | minta webshop projekt |
| `js/render.js` | modell → SVG (csomópontok, élek, nyílhegyek) |
| `js/export.js` | PNG képernyőkép |
| `js/interaction.js` | egér, drag & drop, billentyűparancsok |
| `js/panels.js` | paletta, modellböngésző, tulajdonságok, audit |
| `js/main.js` | indítás |

## Alapelv
A modell (`S.els`, `S.rels`) és a diagramok (`S.ds`: csomópontok/élek hivatkozásai) külön élnek.
Minden módosítás a `commit()`-on megy át, ez adja az undo/redo-t.

## Gyakori bővítések
- **Új elemtípus:** `config.js` (`L`, `DT`, `SZ`), majd rajz a `render.js` `shape()` függvényében.
- **Új kapcsolat:** `config.js` (`L`, `DT`, `ES`).
- **Új audit-szabály:** `panels.js` `audit()`.

## Kezelés
- **Görgő:** nagyítás az egérpozíció körül; **középső gomb húzása:** a vászon mozgatása; **Illesztés** gomb: az elemekhez igazított nézet.
- **Átméretezés:** rendszerhatár, úszósáv, összetett állapot és kombinált töredék kijelölve a jobb alsó fogantyúval méretezhető.
- **Szekvenciadiagram:** az aktivációs sávok a hívásokból automatikusan jönnek; az üzeneteket függőlegesen húzva lehet átrendezni. A kombinált töredék operátora és guardja a tulajdonságpanelen állítható.
- **Fork/Join:** a kijelölt elemnél a „Forgatás” gombbal függőlegessé tehető.
- **PNG képernyőkép:** csak az elhelyezett elemek területét menti, akkor is, ha az a látható résznél nagyobb.
- **Címkék:** a nyilak feliratait (és a multiplicitásokat) húzással el lehet vinni; a nyíl mozgatásakor a relatív helyüket tartják.
- **Átnevezés:** diagram/projekt neve dupla kattintással (fül, modellböngésző) vagy a gombokkal.
