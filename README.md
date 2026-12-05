# Webelio – UML modellező

Telepítés és külső függőségek nélkül fut: nyisd meg az `index.html` fájlt bármelyik modern böngészőben (Windows, Linux, macOS).

## Projektstruktúra

A kód az **Egyetlen Felelősség Elve (SRP)** és a **Nyílt/Zárt Elv (OCP)** mentén modulokra bontva épül fel:

| Fájl | Felelősségi kör | 
| ----- | ----- | 
| `index.html` | A felület váza (eszköztár, modellböngésző, eszközpaletta, vászon, tulajdonságpanel) és a szkriptek betöltési sorrendje | 
| `icon.svg` | Alkalmazás ikon | 
| `css/style.css` | Stílusok, világos és sötét színséma (`:root` változók), rácselrendezés és reszponzív nézet | 
| `js/utils.js` | Általános segédfüggvények (`$`, egyedi azonosítók, HTML-escape, fájlletöltés) | 
| `js/config.js` | **Konfiguráció:** diagramtípusok szabályai (`DIAGRAM_RULES`), magyar feliratok (`LABELS`), alapméretek (`DEFAULT_SIZES`), elemtípus-kategóriák és kapcsolatstílusok (`EDGE_STYLES`) | 
| `js/state.js` | Alkalmazásállapot (`AppState`), `localStorage` automatikus mentés/visszatöltés, Undo/Redo történetkezelés, modell- és diagramműveletek | 
| `js/geometry.js` | Csomópontok befoglaló méretei, középpontjai, szekvencia-életvonalak hossza és diagramhatárok számítása | 
| `js/sequence.js` | Szekvenciadiagram elrendezési motor: egymásba ágyazott aktivációs sávok mélysége, X-határai és hívás–válasz párosítása | 
| `js/routing.js` | Akadálykerülő ortogonális élvezetés, portkiosztás és A\* útvonalkereső algoritmus | 
| `js/render.js` | Tiszta SVG-generálás (`NODE_RENDERERS` regiszter, kapcsolatok, nyílhegy-markerek, szellem-előnézet) | 
| `js/viewport.js` | Nézetvezérlés (nagyítás, kicsinyítés, nézet illesztése) és globális billentyűparancsok | 
| `js/interaction.js` | Vászon-interakciók: egérkezelés, elemek elhelyezése, mozgatása, átméretezése és drag & drop a modellböngészőből | 
| `js/panels.js` | Eszközpaletta, modellböngésző fa, tulajdonságszerkesztő panel és megerősítő dialógusok | 
| `js/export.js` | Önálló SVG előállítása CSS-változók feloldásával és nagy felbontású PNG képernyőkép exportálása | 
| `js/main.js` | Alkalmazás indítása, automatikus mentés visszatöltése és lapbezárás elleni védelem (`beforeunload`) | 

## Architektúra és alapelvek

* **Modell és nézet szétválasztása:** A közös modellelemek (`AppState.project.els`) és kapcsolatok (`AppState.project.rels`) függetlenek az egyes diagramoktól (`AppState.project.ds`). Egy osztály vagy szereplő több diagramon is megjelenhet.

* **Automatikus mentés és történetkezelés:** Minden módosítás pillanatképet készít a visszavonáshoz (`Undo` / `Redo`), és azonnal menti az állapotot a böngésző `localStorage` tárhelyébe (`uml_editor_autosave_v1`). Oldal-újratöltéskor a munka automatikusan visszatöltődik, új projekt indításakor vagy fájl megnyitásakor pedig a program jóváhagyást kér.

* **Bővíthetőség (OCP):**

  * **Új elemtípus hozzáadása:** vedd fel a `js/config.js` fájlba (`LABELS`, `DIAGRAM_RULES`, `DEFAULT_SIZES`), majd adj hozzá egy rajzolófüggvényt a `js/render.js` `NODE_RENDERERS` objektumához.

  * **Új kapcsolattípus hozzáadása:** vedd fel a `js/config.js` fájlba (`LABELS`, `DIAGRAM_RULES`, `EDGE_STYLES`).

## Támogatott diagramtípusok

1. **Osztálydiagram:** Osztály (absztrakt, attribútumok, műveletek), Interfész, Felsorolás, Asszociáció, Aggregáció, Kompozíció, Öröklődés, Megvalósítás, Függőség.

2. **Használati eset diagram:** Szereplő, Használati eset, Rendszerhatár; Asszociáció, Include, Extend, Öröklődés.

3. **Szekvenciadiagram:** Életvonal, Szereplő, Aktivációs sáv, Kombinált töredék (`alt`, `opt`, `loop`, `par`, `break`, `ref`, `neg`, `critical`); Szinkron hívás, Aszinkron hívás, Válasz, Create, Önhívás.

4. **Aktivitásdiagram:** Úszósáv, Kezdőpont, Tevékenység, Időzítő, Elágazás/Merge, Fork/Join, Végpont, Ág vége, Objektum; Vezérlés, Adatfolyam (pin címkékkel).

5. **Állapotgép diagram:** Kezdőpont, Állapot, Összetett állapot, Choice, Fork/Join, Sekély előzmény (`H`), Mély előzmény (`H*`), Végpont, Átmenet (`esemény [őr] / művelet`).

## Kezelés és gyorsbillentyűk

* **Navigáció a vásznon:** Egérgörgővel nagyítás/kicsinyítés a kurzor körül; középső egérgomb húzásával a vászon eltolása; az eszköztár **⛶** gombjával a nézet automatikus illesztése.

* **Elemek újrafelhasználása:** A bal oldali modellböngésző *„Másik diagramról / rejtett”* listájából a meglévő elemek áthúzhatók az aktuális diagramra (szekvenciadiagramon az osztályból automatikusan életvonal jön létre).

* **Átméretezés:** A rendszerhatár, az úszósáv, az összetett állapot és a kombinált töredék kijelölve a jobb alsó fogantyúval méretezhető. Szekvenciadiagramon az aktivációs sávok hossza az alsó fogantyúval állítható.

* **Címkék mozgatása:** A kapcsolatok feliratai és multiplicitásai a vásznon szabadon elhúzhatók.

* **Billentyűparancsok:**

  * `Ctrl + Z` / `Ctrl + Y` (vagy `Ctrl + Shift + Z`): Visszavonás / Újra

  * `Del`: Kijelölt elem vagy kapcsolat elrejtése az aktuális diagramról (a modellben megmarad)

  * `Shift + Del`: Kijelölt elem vagy kapcsolat végleges törlése a teljes modellből

  * `Esc`: Aktív rajzolóeszköz vagy kapcsolatrajzolás megszakítása

* **Export és mentés:** A projekt `.json` formátumban menthető és visszatölthető, a **📷** gombbal pedig csak az elhelyezett elemeket tartalmazó, nagy felbontású `.png` kép exportálható.