# Webelio – UML modellező

Telepítés és külső függőségek nélkül fut: nyisd meg az `index.html` fájlt bármelyik modern böngészőben (Windows, Linux, macOS).

## Projektstruktúra

A kód a **SOLID alapelvek** (egyetlen felelősség – SRP, nyílt/zárt elv – OCP, függőségek megfordítása – DIP) mentén modulokra bontva épül fel:

| Fájl | Felelősségi kör |
| ----- | ----- |
| `index.html` | A felület váza (eszköztár, modellböngésző, eszközpaletta, vászon, tulajdonságpanel) és a szkriptek betöltési sorrendje |
| `icon.svg` | Alkalmazás ikon |
| `css/style.css` | Stílusok, világos és sötét színséma (`:root` változók), rácselrendezés és reszponzív nézet |
| `js/utils.js` | Általános segédfüggvények (`$`, egyedi azonosítók, HTML-escape, fájlletöltés) |
| `js/config.js` | **Konfiguráció:** diagramtípusok szabályai (`DIAGRAM_RULES`), magyar feliratok (`LABELS`), alapméretek (`DEFAULT_SIZES`), elemtípus-kategóriák és kapcsolatstílusok (`EDGE_STYLES`) |
| `js/state.js` | UI-független alkalmazásállapot (`AppState`), egy- és többszörös kijelölés (`selectedIds`), `localStorage` automatikus mentés/visszatöltés, Undo/Redo történetkezelés, modell- és diagramműveletek |
| `js/geometry.js` | Csomópontok befoglaló méretei, középpontjai, szekvencia-életvonalak hossza és diagramhatárok számítása |
| `js/sequence.js` | Szekvenciadiagram elrendezési motor: kézi és hívásból eredő aktivációs sávok mélysége, X-határai, kijelölési állapota és hívás–válasz párosítása |
| `js/routing.js` | Akadálykerülő ortogonális élvezetés, ki- és bemeneti portkiosztás, valamint A\* útvonalkereső algoritmus |
| `js/render.js` | Tiszta SVG-generálás (`NODE_RENDERERS` regiszter, kapcsolatok, végpontfogantyúk, nyílhegy-markerek, szellem-előnézet és kijelölő téglalap) |
| `js/viewport.js` | Nézetvezérlés (nagyítás, kicsinyítés, nézet illesztése) és globális billentyűparancsok |
| `js/interaction.js` | Vászon-interakciók: egérkezelés, elemek elhelyezése (szekvenciaüzenetek közbeékelésével), téglalapos és többszörös kijelölés, csoportos mozgatás, átméretezés, él-végpontok áthúzása és drag & drop a modellböngészőből |
| `js/panels.js` | Eszközpaletta, modellböngésző fa, regiszter-alapú tulajdonságszerkesztő panel (`ELEMENT_PROP_BUILDERS`) és megerősítő dialógusok |
| `js/export.js` | Önálló SVG előállítása CSS-változók feloldásával és nagy felbontású PNG képernyőkép exportálása |
| `js/main.js` | Alkalmazás indítása (*Composition Root*), életciklus-hookok (`onChange`, `onBeforeMutate`) bekötése, automatikus mentés visszatöltése és lapbezárás elleni védelem (`beforeunload`) |

## Architektúra és alapelvek

* **Modell és nézet szétválasztása (SRP & DIP):** A közös modellelemek (`AppState.project.els`) és kapcsolatok (`AppState.project.rels`) függetlenek az egyes diagramoktól (`AppState.project.ds`). Egy osztály vagy szereplő több diagramon is megjelenhet. A `js/state.js` teljesen független a DOM-tól és a UI-panelektől; a módosítás előtti függő szerkesztések lezárását az `AppState.onBeforeMutate` életciklus-hook biztosítja, amelyet a `js/main.js` köt össze a felülettel.

* **Automatikus mentés és történetkezelés:** Minden módosítás pillanatképet készít a visszavonáshoz (`Undo` / `Redo`), és azonnal menti az állapotot a böngésző `localStorage` tárhelyébe (`uml_editor_autosave_v1`). Oldal-újratöltéskor a munka automatikusan visszatöltődik, új projekt indításakor vagy fájl megnyitásakor pedig a program jóváhagyást kér.

* **Bővíthetőség (OCP):**
  * **Új elemtípus hozzáadása:** vedd fel a `js/config.js` fájlba (`LABELS`, `DIAGRAM_RULES`, `DEFAULT_SIZES`), adj hozzá egy rajzolófüggvényt a `js/render.js` `NODE_RENDERERS` objektumához, és szükség esetén egy tulajdonságszerkesztő építőt a `js/panels.js` `ELEMENT_PROP_BUILDERS` regiszteréhez.
  * **Új kapcsolattípus hozzáadása:** vedd fel a `js/config.js` fájlba (`LABELS`, `DIAGRAM_RULES`, `EDGE_STYLES`).

## Támogatott diagramtípusok

1. **Osztálydiagram:** Osztály (absztrakt, attribútumok, műveletek), Interfész, Felsorolás, Asszociáció, Aggregáció, Kompozíció, Öröklődés, Megvalósítás, Függőség.
2. **Használati eset diagram:** Szereplő, Használati eset, Rendszerhatár; Asszociáció, Include, Extend, Öröklődés.
3. **Szekvenciadiagram:** Életvonal, Szereplő, Aktivációs sáv, Kombinált töredék (`alt`, `opt`, `loop`, `par`, `break`, `ref`, `neg`, `critical`); Szinkron hívás, Aszinkron hívás, Válasz, Create, Önhívás.
4. **Aktivitásdiagram:** Úszósáv, Kezdőpont, Tevékenység, Időzítő, Elágazás/Merge, Fork/Join, Végpont, Ág vége, Objektum; Vezérlés, Adatfolyam (pin címkékkel).
5. **Állapotgép diagram:** Kezdőpont, Állapot, Összetett állapot, Choice, Fork/Join, Sekély előzmény (`H`), Mély előzmény (`H*`), Végpont, Átmenet (`esemény [őr] / művelet`).

## Kezelés és gyorsbillentyűk

* **Navigáció a vásznon:** Egérgörgővel nagyítás/kicsinyítés a kurzor körül; középső egérgomb húzásával a vászon eltolása; az eszköztár **⛶** gombjával a nézet automatikus illesztése.
* **Többszörös kijelölés és csoportos mozgatás:** Üres területen húzott kijelölő téglalappal (teljes befoglalással) vagy `Shift` / `Ctrl` + kattintással több elem és kapcsolat egyszerre kijelölhető és együtt mozgatható. Konténerek (rendszerhatár, úszósáv, összetett állapot) mozgatásakor a bennük lévő elemek, életvonalak mozgatásakor pedig a hozzájuk tartozó aktivációs sávok és üzenetek is együtt mozognak.
* **Szekvenciaüzenetek közbeékelése és aktivációs sávok:** Új szekvenciaüzenet elhelyezésekor az alatta lévő üzenetek automatikusan lejjebb tolódnak. A hívásokból eredő és a kézzel felvett aktivációs sávok hossza az alsó fogantyúval állítható (a párosított válaszüzenettel együtt).
* **Kapcsolatok útvonalának testreszabása:** Nem-szekvencia diagramokon a kijelölt kapcsolat ki- és bemeneti végpontja a csomópont másik oldalára áthúzható, vagy a tulajdonságpanelben állítható és visszaállítható.
* **Elemek újrafelhasználása:** A bal oldali modellböngésző *„Másik diagramról / rejtett”* listájából a meglévő elemek áthúzhatók az aktuális diagramra (szekvenciadiagramon az osztályból automatikusan életvonal jön létre).
* **Átméretezés és címkék:** A rendszerhatár, az úszósáv, az összetett állapot és a kombinált töredék kijelölve a jobb alsó fogantyúval méretezhető. A kapcsolatok feliratai és multiplicitásai a vásznon szabadon elhúzhatók.
* **Billentyűparancsok:**
  * `Ctrl + Z` / `Ctrl + Y` (vagy `Ctrl + Shift + Z`): Visszavonás / Újra
  * `Del`: Kijelölt elem(ek) vagy kapcsolat(ok) elrejtése az aktuális diagramról (a modellben megmaradnak)
  * `Shift + Del`: Kijelölt elem(ek) vagy kapcsolat(ok) végleges törlése a teljes modellből
  * `Esc`: Aktív rajzolóeszköz megszakítása és a kijelölés törlése
* **Export és mentés:** A projekt `.json` formátumban menthető és visszatölthető, a **📷** gombbal pedig csak az elhelyezett elemeket tartalmazó, nagy felbontású `.png` kép exportálható.