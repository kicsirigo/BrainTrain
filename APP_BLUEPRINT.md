# Agytréning Alkalmazás — Teljes Fejlesztési és Architekturális Kézikönyv (Blueprint)

Ez a dokumentum a [`docs/BRAIN_TRAINING_GAMES.md`](./BRAIN_TRAINING_GAMES.md), [`docs/PERSONALIZATION_AND_ADAPTATION.md`](./PERSONALIZATION_AND_ADAPTATION.md) és [`docs/UI_UX_GUIDE.md`](./UI_UX_GUIDE.md) specifikációk teljes összefoglalása. Célja, hogy **egyetlen, strukturált mérnöki tervrajzban (blueprintben)** mutassa be, hogyan építhető fel egy ilyen komplexitású, adaptív kognitív tréningalkalmazás az alapoktól: az adatvezérelt 2D játékmotortól és a 40 játékmechanikától kezdve a matematikai szinten definiált személyre szabási algoritmusokon át a teljes UI/UX rendszerig.

---

## 1. Rendszerarchitektúra és Rétegek

Egy modern mobil agytréning-alkalmazás négy jól elkülönülő rétegre bontható:

1. **Natív Alkalmazásváz és UI Réteg (Presentation & Navigation Layer):**
   - Portré módra (`portrait`) rögzített képernyők (Activity/Fragment vagy modern deklaratív UI), amelyek egy **View ↔ Mediator** (`IMVCView` ↔ `IMVCMediator`) mintán keresztül kommunikálnak az üzleti logikával.
   - A nézetek kizárólag állapot-értékobjektumokat (`ViewValueObject`) jelenítenek meg, és felhasználói interakciókat továbbítanak a Mediátornak, amely Dependency Injection (pl. Autofac / Hilt / Koin) konténerből kapja a szolgáltatásokat.
2. **2D Játékmotor és Keretrendszer (`ExerciseEngine`):**
   - A játékok egy közös, konfiguráció-vezérelt 2D renderelő motorban (pl. MonoGame / Cocos2D / Flame / LibGDX / Skia) futnak egyetlen hoszt képernyőn (`ExerciseActivity`) belül.
   - A natív HUD (időzítő, pontszám, aktuális szint, szünet/súgó gombok, oktató ablak) a 2D játékfelület (`SurfaceView`) fölött helyezkedik el rétegként (overlay).
3. **Adaptív Személyre Szabási és Edzéstervező Motor (Domain & Personalization Layer):**
   - Felelős a szintfelmérőkből származó kognitív profil kiszámításáért, a korcsoport-alapú hisztogram-normalizációért, a ciklusok és napi edzések (sessionök) összeállításáért, valamint az edzés közbeni és utáni zárt hurkú (closed-loop) nehézségszabályozásért.
4. **Adat-, Konfiguráció- és Szinkronizációs Réteg (Data & Config Layer):**
   - **JSON-alapú játék- és tréningkonfigurációk:** A játékok szintjei (`levels[]`), paraméterei, időkorlátai és a tréningkatalógus (`TrainingConfig.json`) statikus vagy távolról frissíthető (Remote Config) JSON fájlokból töltődnek be.
   - **Helyi titkosított adatbázis (SQLite / SQLCipher):** Offline-first működés az edzéseredmények (`workout_results`), domén-pontszámok (`domain_scores`), statisztikák (`statistics`) és ciklusállapotok tárolására, háttérbeli REST API szinkronizációval.

---

## 2. A Játékmotor (`ExerciseEngine`) Felépítése

Minden egyes játék ugyanarra az egységes **Model–View–Controller + JSON Configuration + Terminator** architektúrára épül.

### 2.1 Dinamikus Játékbetöltés és JSON Konfiguráció
Amikor a felhasználó elindít egy gyakorlatot, az `ExerciseInitializer` beolvassa az adott játékhoz és nehézségi kategóriához (`Easy`, `Medium`, `Hard` vagy `Assessment`) tartozó JSON fájlt:
```json
{
  "exercise": {
    "id": "PathFinder",
    "settingsClassName": "PathFinder.Model.PathFinderLevelSettings, PathFinder",
    "exerciseConfig": {
      "modelClassName": "PathFinder.Model.PathFinderModel, PathFinder",
      "controllerClassName": "PathFinder.Controller.PathFinderController, PathFinder",
      "viewClassName": "PathFinder.View.PathFinderView, PathFinder",
      "assetClassName": "PathFinder.View.PathFinderAssets, PathFinder",
      "terminatorClassNames": ["ExerciseEngine.Terminator.TimeBasedTerminator"],
      "minD": 0,
      "maxD": 22,
      "enforceTimeout": false,
      "animationSpeedFactor": 1.0,
      "numberOfCorrections": 0,
      "levels": [ ... ]
    }
  }
}
```
- **Alapszabály:** Ugyanaz a játékkód fut `Easy`, `Medium`, `Hard` és `Assessment` módban is — a különbséget kizárólag a betöltött JSON fájl `levels[]` tömbje és a `Terminator` típusa adja.

### 2.2 Állapotgép (`StateMachine`) és Körök Életciklusa
A játékvezérlő (`BaseExerciseController`) egy szigorú, játék-szálon (`RunOnGameThread`) futó állapotgépet hajt végre. Minden állapotváltás értesíti a `Terminator`-t (`StateTerminationTrigger`).

| Állapot ID | Állapot neve | Feladata |
|---:|---|---|
| `1` | `INIT` | Jelenet, eszközök (assets) és kezdőállapot inicializálása |
| `2` | `SHOW_ROUND` | Az új kör feladványának (rejtély, kártyák, útvonal) felépítése és bemutatása |
| `3` | `INPUT` | Várakozás a játékos bemenetére; elindul a kör-időzítő (`_timeoutTimer`) és a reakcióidő-mérés |
| `4` | `WRONG_ANSWER` | Hibás válasz visszajelzés, szorzó nullázása, `CurrentBadRuns++` |
| `5` | `CORRECT_ANSWER` | Helyes kör vége, pontszám és szorzó növelése, `CurrentGoodRuns++`, szintlépés ellenőrzése |
| `6` | `CORRECT_STEP` | Többlépéses körökben egy részfeladat helyes teljesítése |
| `7` | `WRONG_STEP` | Többlépéses körökben hibás részlépés |
| `8` | `MEMORIZE_STEP` | Memorizálási fázis (opcionális `_timeoutTimer` a `MemorizeTimeout` alapján) |
| `9` | `NEW_LEVEL` | *(Szintfelmérő / Assessment)* Új szint vagy gyakorló/teszt fázis bemutató képernyője |
| `10` | `LEVEL_FINISHED` | *(Szintfelmérő / Assessment)* Szint végi összegző overlay |
| `11..13` | *Egyedi állapotok* | Pl. a `Reflector` játékban: `11 = MemorizePattern`, `12 = SolveDisturber`, `13 = InsertPattern` |

### 2.3 Játékmódok, Időzítők és Terminatorok
A `BaseExerciseController` három fő időzítőt kezel:
- **`_exerciseTimer` (1000 ms tick):** A teljes gyakorlat eltelt idejét méri, és frissíti a HUD-ot.
- **`_timeoutTimer`:** Az aktuális kör vagy memorizálási fázis egyedi időkorlátját (`RoundData.Timeout` / `MemorizeTimeout`) felügyeli.
- **`_levelTimeoutTimer`:** Szintfelmérő (`Assessment`) módban az adott szint maximális idejét (`levelTimeout`) korlátozza.

**Játékmódok (`ExerciseMode`) és Terminatorok:**
1. **`Normal` (`TimeBasedTerminator`):**
   - Minden normál edzésgyakorlat pontosan **90 másodpercig** (`"duration": 90`) tart (a régebbi szintfelmérők 60 másodpercig).
   - Amikor az eltelt idő eléri a 90 másodpercet, a Terminator beállítja a `_timeIsUp = true` jelzőt, de **megvárja az aktuális kör befejezését** (`IsRoundFinished && !AllowContinueForLevelUp`), így nem szakítja félbe a játékost.
2. **`Survivor` (`SurvivorTerminator`):**
   - Az első hibás kör végén (`TotalBadRuns >= 1`) azonnal véget ér a játék.
3. **`Practice` / Tanuló mód (`PracticeTerminator`):**
   - Nincs időkorlát, nem ad pontot, a HUD elrejti az órát, a motivációs feliratokat kikapcsolja, és csak akkor ér véget, ha a felhasználó manuálisan kilép.
4. **Modern Szintfelmérő (`AssessmentState`, `duration: 0`):**
   - `Practice` (gyakorló) és `Test` (éles, néma visszajelzésű) fázisokból áll, amelyeket körszám-limitek vagy szintenkénti `levelTimeout` zár le.

### 2.4 Pontozás, Dinamikus Szorzó és Játékon Belüli Szintlépés
1. **Körönkénti pontszám (`BaseExerciseModel.UpdateScore`):**
   - Bemelegítő körökben (`WarmUpState.Enabled`, a szint első `warmUpRounds` körében) **nem jár pont** és nincs nehézségváltás.
   - Éles körben:
     $$\text{Score} \mathrel{+}= \text{GetScoresByLevel}(\text{CurrentDifficulty}) \times \text{MultiplierValue}$$
2. **Kezdőszint-kompenzációs bónusz (`GetScoreForStartingDifficulty`):**
   - Ha a játékos nem a `0.` szintről indul (hanem pl. a `10.` szintről), a motor a játék indulásakor **leszimulálja** a `0 .. startDifficulty - 1` szintek hibátlan végigjátszását (`GetGoodRunsByLevel(lvl)` helyes körrel és a közben felépülő szorzóval), és ezt a pontszámot kezdőértékként jóváírja. Így a magasabb szintről indulók pontszáma összehasonlítható marad.
3. **Dinamikus szorzó (`DynamicMultiplierConfig`):**
   - A szintkonfiguráció `multiplierSteps` tömbje (pl. `[5, 5, 5]`) határozza meg, hány egymást követő helyes válasz után nő a szorzó (`1x → 2x → 3x → 4x`).
   - Bármilyen hibás válasz azonnal visszaállítja a szorzót `1x`-re.
4. **In-Game Adaptív Szintlépés (`UpdateDifficulty`):**
   - **Helyes kör:** `CurrentBadRuns = 0`, `CurrentGoodRuns++`. Ha `CurrentGoodRuns >= GetGoodRunsByLevel(d)` és `d < MaxDifficulty`, akkor `CurrentDifficulty++` (`LevelState.UP`), `CurrentGoodRuns = 0`.
   - **Hibás kör:** `CurrentGoodRuns = 0`, `CurrentBadRuns++`. Ha `CurrentBadRuns >= GetBadRunsByLevel(d)` és `d > MinDifficulty`, akkor `CurrentDifficulty--` (`LevelState.DOWN`), `CurrentBadRuns = 0`.
   - *Kíméleti szabály:* Új szintre érkezéskor (`LevelState.NEW`), visszalépéskor (`LevelState.DOWN`) és `Practice` módban a kör-időkorlát (`timeout`) automatikusan ki van kapcsolva az első körre.

---

## 3. Kognitív Domének, Akadálymentesítés és a 40 Játék Katalógusa

### 3.1 Kognitív Domének és Akadálymentesítési Szűrők
Minden gyakorlat százalékos súlyokkal kapcsolódik a 4 elsődleges kognitív doménhez:
- **`1` = Sebesség (Speed)** — információfeldolgozási sebesség, reakcióidő.
- **`2` = Következtetés (Reasoning)** — logikai, matematikai és vizuális-térbeli problémamegoldás.
- **`3` = Figyelem (Attention)** — szelektív, megosztott és tartós figyelem, gátlási kontroll (Go/No-Go, Stroop).
- **`4` = Memória (Memory)** — munkamemória (N-back, komplex terjedelem), vizuális-térbeli és verbális memória.
- *(Kiegészítő domének: `5` = Önszabályozás, valamint a CFQ kérdőív alskálái: `101` = Feledékenység, `102` = Elterelhetőség, `103` = Téves riasztás / hibázási hajlam).*

**Akadálymentesítési jelzők (`IExerciseConfiguration`):**
- `UsesColors` (**7 játék**): Kizárva, ha a felhasználó bekapcsolja a **Színtévesztés (Colorblind)** szűrőt.
- `UsesArithmetic` (**7 játék**): Kizárva, ha a felhasználó bekapcsolja a **Diszkalkulia (Dyscalculia)** szűrőt.
- `UsesDictionary` (**9 játék**): Nyelvfüggő szótárat (`TaskDictionary` + `CheckDictionary`) használ; CJK (kínai/japán/koreai) nyelveken 4–6 karakteres maximális szóhossz-korláttal.
- `UsesComprehensionFeature` (**6 játék**): Szövegértési / komplex szabályértelmezési igényű gyakorlatok.

### 3.2 Az Összes Játék és Szintfelmérő Mechanikája

Az alkalmazás **37 aktív tréningcsoportot** (csoportonként 3 nehézségi tierrel: `Medium 1xx`, `Easy 2xx`, `Hard 3xx` = **111 tréning workout**, mind 90s), **13 klasszikus (60s) szintfelmérőt**, **5 modern (0s, fázis-vezérelt) szintfelmérőt** és **1 inaktív játékot** (`FaceMemo`) tartalmaz:

| # | Játék ID (UI Cím) | Domén súlyok (`ID:%`) | Szintek | Szűrők | Játékmechanika és Szintskálázás Röviden |
|---:|---|---|---:|---|---|
| 1 | **`Memobox`** *(Memobox)* | 4:60, 3:25, 1:15 | 21 | — | Színes alakzatok ugranak be (`inSteps 1..12`), ki (`outSteps 0..2`) és át (`swapSteps 0..3`) max. 4 zárt doboz között, miközben a dobozok is helyet cserélnek (`boxSwap 1..4`). A végén kérdések: hány adott színű/formájú elem van egy dobozban. |
| 2 | **`FormFever`** *(Form Fever)* | 3:60, 4:25, 1:15 | 12 | `Colors` | Memorizálni kell `1..12` szabálykártyát (szín/kitöltés/forma kombinációk). Ezután felvillanó alakzatokról kell eldönteni, hogy megfelelnek-e valamelyik szabálynak; a szabálykártyák `4..26` jó válasz után elhalványulnak. |
| 3 | **`Reflector`** *(Reflector)* | 4:60, 3:25, 2:15 | 35 | `Arith`, `Dict` | **Komplex munkamemória-terjedelem:** `1..7` ciklusban (`memLoops`) egy hatszögrácson kell `1..12` szimbólumot/betűt/szót megjegyezni, de minden memorizálás után `3.6–5.3s` figyelemelterelő feladatot (tükrözés, egyenlet-összehasonlítás, kártyaforgatás vagy szókirakó) kell megoldani, mielőtt a teljes mintát visszaidézné a játékos. |
| 4 | **`AlphabetSoup`** *(Alphabet Soup)* | 1:70, 3:30 | 9 | `Dict` | Betű- vagy szótag-csempékből (`itemSize 1..3`) álló rácson kell értelmes szavakat kirakni. Magasabb szinten a csempék `2–3` másodpercenként mozognak (`ItemMovement`) vagy helyet cserélnek (`ItemSwitching`). |
| 5 | **`Rotator`** *(Rotator)* | 2:60, 1:25, 3:15 | 15 | `Colors` | Mentális forgatás: egy `3x3`-as referencia-mátrixot kell megtalálni `2..6` mozgó (kör vagy négyzet pályán keringő), saját tengelyük körül forgó és egymással helyet cserélő jelölt kártya között. |
| 6 | **`Solitaria`** *(Solitaria)* | 2:70, 1:30 | 13 | `Colors`, `Compr` | Kakukktojás-keresés `6..10` kártya között 3 tulajdonság (Minta, Forma, Szín) alapján. A többi kártya párokat/hármasokat alkot; a megkülönböztető jegyek száma `3`-ról `1`-re csökken (1 jegynél a szín önmagában nem lehet az egyetlen különbség). |
| 7 | **`ChainReaction`** *(Chain Reaction)* | 4:60, 1:25, 2:15 | 15 | `Arith` | Folyamatos fejszámolási lánc (`+`, `-`, `*`, `/`), ahol az előző eredmény a következő művelet bal operandusa. Magasabb szinten max. 5 szimbólum-szám helyettesítés lép be, amelyek 1 helyes lépés után eltűnnek, így fejben kell tartani az értéküket. |
| 8 | **`Restorer`** *(Restorer)* | 4:100 | 18 | `Dict` | `2..12` kártya (szimbólumok vagy szavak 50%-os eséllyel) jelenik meg egy alakzatban. Memorizálás után `1..12` kártya lefordul, és egy `0..12` zavaró elemet is tartalmazó tálcáról kell visszapótolni őket. |
| 9 | **`MathBlitz`** *(Math Blitz)* | 1:70, 2:30 | 25 | `Arith`, `Compr` | Gyors tempójú egyenlet-futószalag (`2..4` tag, zárójelekkel). A hiányzó számot (`OPERAND`) vagy műveleti jelet (`OPERATION`) kell pótolni. |
| 10 | **`FocusMaster`** *(Focus Master)* | 4:60, 3:25, 1:15 | 16 | — | `1–2` célszimbólum megjegyzése után `1..6` egymást követő képernyőn (max. `5x7` rács, forgó/halványuló elemekkel és zavaró szimbólumokkal) kell megszámolni a célszimbólumok összes előfordulását. |
| 11 | **`Symbolism`** *(Symbolism + Assess `1111`)* | 1:70, 4:30 | 13 | — | Digit-Symbol Substitution (DSST): `2..12` karakter-szimbólum pár gyors párosítása. Ha egy kártyát többször helyesen választunk, lefordul (emlékezetből kell nyomni), a gombok pedig időnként megkeverednek. Az `1111` szintfelmérőben 120s alatt 8 szimbólum-kód párral: $\text{Score} = \text{Round}(\text{Correct} \times \text{Accuracy}^2)$. |
| 12 | **`Formula`** *(Formula)* | 2:70, 1:30 | 12 | `Arith`, `Compr` | Adott egy céleredmény és egy műveleti jel (`+`, `-`, `*`, `/`, értékek `10..250`-ig). A `3..6` számcsempe közül kell kiválasztani azt a két számot, amelyek kiadják az eredményt. |
| 13 | **`FormFusion`** *(Form Fusion)* | 2:70, 1:30 | 15 | `Compr` | Vizuális halmazműveletek `2x2`–`4x4` rácsmintákon: `2` vagy `3` rácsminta összeadása (`+`, unió) és kivonása (`-`, különbség) után a 4 válaszlehetőségből kell kiválasztani a helyes eredménymintát. |
| 14 | **`TrailTracker`** *(Trail Tracker)* | 2:70, 1:30 | 16 | — | Egy `6x6`-os rácson a kezdőmezőről indulva kell fejben végigkövetni `3..12` irányjelző ikont (egyenes, 90°-os kanyar, cikcakk, 180°-os visszafordulás), majd rábökni a végső érkezési mezőre. |
| 15 | **`LogiLadder`** *(Logiladder)* | 2:100 | 20 | `Arith`, `Compr` | Számsorozat-folytatás: `1–2` normál váltakozó szabály és `0–1` másodrendű fraktálszabály (ahol maga a lépésköz is szabály szerint változik) alapján kell kiszámolni a sorozat következő elemét. |
| 16 | **`MathRobatics`** *(Mathrobatics)* | 4:60, 1:25, 2:15 | 29 | `Arith` | Párhuzamos munkamemória-számolás: `1..6` független kártyán futnak külön számolási láncok felváltva. Magasabb szinten a kártyák részeredményei elrejtődnek (`historyVisible = false`), így mind a 6 kártya aktuális értékét külön kell fejben tartani. |
| 17 | **`Memoflow`** *(Memoflow)* | 4:70, 3:30 | 10 | — | Klasszikus vizuális **N-back** (`1-back` – `7-back`, `numCards 2..8`): folyamatosan érkező kártyáknál (`0.8–1.4s` tempó) kell jelezni, ha az aktuális kártya megegyezik az $N$ lépéssel korábbival. |
| 18 | **`FlashGlance`** *(Flash Glance)* | 1:70, 3:30 | 24 | `Colors` | Számcsempék növekvő (`Up`) vagy csökkenő (`Down`) sorrendű lekoppintása, opcionálisan csak egy megadott színre szűrve (`1..3` szín), miközben a csempék mozognak, forognak és helyet cserélnek. |
| 19 | **`Shuffler`** *(Shuffler)* | 4:70, 3:30 | 19 | — | "Itt a piros, hol a piros": `2..11` kártyából `1..10` felfordítva látszik, egyet megjelölnek célként, majd lefordítás után `1..6` páronkénti keverést (`numShuffles`) kell szemmel követni. |
| 20 | **`ClockWise`** *(Clockwise)* | 3:70, 1:30 | 26 | — | Egy `8..30` színes/formájú pontból álló, visszafelé forgó óralapon lépkedő mutatót kell figyelni, és jelezni minden anomáliát (kihagyott pozíció, színváltozás vagy formaváltozás). |
| 21 | **`PathFinder`** *(Path Finder)* | 4:70, 3:30 | 23 | — | Korszakalkotó Corsi-blokk jellegű térbeli memória: pontok között felépülő `1..12` lépéses, önmagát keresztező (`numCrossings`), többször érintett (`visits`) és elmozduló (`DotMoveConfig`) útvonalat kell **ugyanabban a sorrendben** visszakoppintani. |
| 22 | **`PathFinderReverse`** *(Path Finder Reverse)* | 4:70, 3:30 | 23 | — | A `PathFinder` fordított változata: a bemutatott útvonalat **visszafelé (az utolsó ponttól az elsőig)** kell reprodukálni. |
| 23 | **`ColorCraze`** *(Colour Craze)* | 3:70, 1:30 | 12 | `Colors` | Stroop-interferencia feladat: `3..12` kártya közül kell kiválasztani azt, amelyik `Szín` vagy `Szimbólum` szerint egyezik a feladvánnyal — vagy negáció (`IsNot`, max. 50% eséllyel) esetén *nem* egyezik. |
| 24 | **`Turnabout`** *(Turnabout)* | 4:60, 2:25, 3:15 | 34 | — | Egy `2x2`–`4x4` rácson `1..14` szimbólum helyét kell megjegyezni. Lefordítás után az egész tábla többször elfordul (`90°/180°/270°/360°` előjelesen) és mezőket cserél, majd `1..6` kérdezett szimbólum új helyét kell megjelölni. |
| 25 | **`QuantumLeap`** *(Quantum Leap)* | 3:70, 1:30 | 17 | `Colors` | Flanker-típusú gátlási kontroll egy `5x6`-os függőlegesen görgetett platformerben: `1..7` nyíl közül a középső (vagy a játékos színével egyező) irányába kell ugrani (`balra-fel`, `fel`, `jobbra-fel`), elkerülve az inkongruens zavaró nyilakat és csapdákat. |
| 26 | **`SpeedOfLight`** *(Speed of Light)* | 3:70, 1:30 | 24 | `Colors` | Útvonaltervezés és Go/No-Go gátlás `3x3`–`5x8` rácson: előre memorizált `3x1`-es színes közlekedésilámpa-minták (`NoGo`) felvillanásakor tilos lépni, míg `Go` és `FakeNoGo` jelzésnél csillagokat gyűjtve kell eljutni a célba. |
| 27 | **`Wordsmith`** *(Wordsmith)* | 1:70, 2:30 | 26 | `Dict` | `1–2` szót kell összeállítani úgy, hogy minden betűpozícióban 2 kártya (az igazi betű és 1 zavaró betű) közül választunk. Magasabb szinten egyes betűk pár másodperc után eltűnnek vagy szimbólummá változnak. |
| 28 | **`WordAcrobat`** *(Word Acrobat)* | 1:70, 2:30 | 26 | `Dict` | Anagramma-kirakó `1–2` szóra (`[3]`-tól `[6,6]` betűig), zavaró betűkkel, eltűnő (`memory`) és ikonná változó (`symbol`) karakterekkel, valamint forgó/rezgő animációval. |
| 29 | **`VerbalVoyager`** *(Verbal Voyager)* | 1:70, 2:30 | 23 | `Dict` | Egy betűkészlet körül `2..4` égtáj irányában szavak jelennek meg. `Go` módban a kirakható szót, `Inverse` módban a *nem* kirakható szót, `NoGo` módban pedig a `"NONE"` gombot kell választani. |
| 30 | **`PolaroidPicture`** *(Flash Memo)* | 4:100 | 26 | — | Egy `4x4`–`5x9` rácson `1..8` memorizálási lépésben felvillan egy `1..11` hosszú útvonal és a rajta elhelyezett `0..8` szimbólum. Ezután vakon végig kell lépkedni az úton, és a szimbólumos mezőkön kiválasztani a megfelelő ikont. |
| 31 | **`MemoPair`** *(Memo Pair)* | 4:70, 1:30 | 26 | `Dict` | `1..9` szó–kulcs (szimbólum, szám vagy `3x3`-as színes minta) pár memorizálása után a szavakat egy `9x10`-es betűrácsban (szókeresőben, vízszintesen/függőlegesen/visszafelé) kell megtalálni és a kulcsukkal összepárosítani. |
| 32 | **`QuickSwitch`** *(Quick Switch + Assess `1132`)* | 3:60, 4:25, 1:15 | 20 | — | Trail-Making Test (TMT) alapú szabályváltó tábla (`5x6` vagy `5x9`): ciklikusan váltakozó szabályok (Számok `+1..+5` lépéssel, Betűk, Színek, Szimbólumok, Formák, Forgatás, Méret) szerint kell sorban lekoppintani a mezőket. Az `1132` felmérő pontszáma: $\text{int}(260 - (\text{TMT\_B} - \text{TMT\_A}) - (\text{Wrong}_1 + \text{Wrong}_3))$. |
| 33 | **`MissingLink`** *(Assess `1133` — Reasoning)* | 2:70, 3:30 | 27 | — | *Csak szintfelmérő:* Raven-mátrix típusú vizuális következtetés. Egy `3x3`-as mátrixban `1..3` egyidejű logikai szabály (`Progression`, `Xor`, `Or`, `And`, `ConsistentUnion`) működik formákra/vonalakra; 8 válaszból kell kiválasztani a jobb alsó elemet. |
| 34 | **`WordSymbolMemory`** *(Assess `1134` & `1234`)* | 4:100 | 3 | `Dict` | *Csak szintfelmérő:* Epizodikus felismerési memória. **L1 (`1134` azonnali):** 20 szó + 15 szimbólum memorizálása (2s/elem), majd 75 elemből (35 cél + 40 csalétek) Igen/Nem felismerés. **L2 (`1234` késleltetett):** A teljes felmérő végén újratanulás nélkül (`skipMemorizePhase: true`) kérdezi ki újra az L1-ben tanult 35 elemet. |
| 35 | **`QuickAlert`** *(Parallel Perfection)* | 3:70, 4:30 | 34 | — | Megosztott figyelem (Dual-modality vigilance): párhuzamosan fut egy **auditív dallam N-back** (`1-back` vagy `2-back`, háttérzenei zavarással) és egy **vizuális Go/No-Go** szimbólumvillogtatás (`0.19s`-ig). Akkor kell koppintani, ha *bármelyik* csatornán céljelenség történik. |
| 36 | **`Parita`** *(Parita)* | 3:70, 4:30 | 35 | — | Klasszikus **Dual N-back** (`1-back` – `7-back`): szinkronban érkező vizuális (szimbólum/szám) és auditív (kimondott számjegyek `1..9`) ingerek külön-külön jelzendő egyezése. |
| 38 | **`WordMemoBox`** *(Word Memobox)* | 4:70, 3:30 | 25 | `Dict` | Folyamatos verbális munkamemória: szavak (`3..8` betű) úsznak be egy dobozba (`0.3–0.6s`), majd `2..7` szavanként `1..5` kérdés következik arról, hogy egy adott szó bent van-e a dobozban (30% csalétek, 20% korábbi körből újrahasznosított szó). |
| 39 | **`Cashier`** *(Memo Mart)* | 4:60, 2:25, 3:15 | 38 | `Arith`, `Compr` | Szupermarket munkamemória és pénztár: (1) bevásárlólista memorizálása (`10–13s`), (2) termékek összeválogatása polcokról (`10%/20%/50%` kedvezményekkel és eltűnő árcédulákkal), (3) pontos fizetés euró érmékkel/bankjegyekkel (minimális érmeszám-korláttal). |
| 40 | **`Collector`** *(Rapid Recall Beta)* | 4:70, 3:30 | 22 | — | Várostérképes auditív-térbeli útvonalmemória: TTS hangbemondás diktálja `1..3` jármű célállomásait, miközben menet közben dinamikus újratervezési események (`SwapLocations`, `ChangeNextLocation`, `AppendNewPath`) módosítják az útvonalat. |
| — | **`FaceMemo`** *(Meeting Memo — Inaktív)* | — | — | — | Virtuális lakásban (`5` szoba) bemutatkozó karakterek arcának, nevének (Levenshtein-távolság $\le \lceil 0.3 \cdot \text{len}\rceil$ toleranciával) és 15+ személyes tulajdonságának megjegyzése, 6-féle figyelemelterelő minijátékkal. |

---

## 4. Személyre Szabás és Adaptív Algoritmusok (Matematikai Modell)

### 4.1 Onboarding Kérdőív vs. 25 Kérdéses CFQ Önértékelés
1. **Onboarding motivációs felmérés (`OnboardingAssessmentManager`):**
   - A regisztráció előtti 12 kérdéses (célok és készség-prioritások) kérdőív **kizárólag marketing/analitikai profilozásra** szolgál, **nem** módosítja a domén-súlyokat vagy a kezdő nehézséget.
2. **25 tételes CFQ (Cognitive Failures Questionnaire) önértékelés (`10001..10025`):**
   - A 2. ciklustól kezdve 28 naponta (`repeat_days: 28`) kerül be a ciklus `0.` (felmérő) ülésébe.
   - 5 fokozatú Likert-skála (`0 = soha .. 4 = nagyon gyakran`).
   - A válaszokat 3 alskálába csoportosítja: `101` (Feledékenység), `102` (Elterelhetőség), `103` (Hibázási hajlam), és súlyozatlan összegzéssel skálázza `0..10000` tartományra:
     $$\text{CFQScore}_s = \text{Round}\!\left(10000 \times \frac{\sum_{i \in s} \text{válasz}_i}{4 \times |s|}\right)$$

### 4.2 Kognitív Szintfelmérés és Hisztogram-Normalizáció
- **1. ciklus felmérői (4 × 60s):** `1025` (`QuantumLeap` — Figyelem), `1021` (`PathFinder` — Memória), `1005` (`Rotator` — Következtetés), `1013` (`FormFusion` — Sebesség).
- **2+ ciklus felmérői (5 lépés, `duration: 0`):** `1134` (`WordSymbolMemory` azonnali — Memória) $\to$ `1133` (`MissingLink` — Következtetés) $\to$ `1111` (`Symbolism` — Sebesség) $\to$ `1132` (`QuickSwitch` — Figyelem) $\to$ `1234` (`WordSymbolMemory` késleltetett felidézés, amelyet a rendszer automatikusan átugrik, ha az `1134` befejezése óta több mint **3 óra / 10800 másodperc** telt el).

**Hisztogram alapú szakaszosan lineáris normalizáció (`WorkoutHistogramVO`):**
Minden játékhoz és korcsoporthoz (`1..8`) tartozik egy eloszlási hisztogram, amelyből meghatározható az 50. percentilis (`ThresholdResult`) és a 100. percentilis (`MaxResult`). A nyers pontszámot (`result`) a következő képlet képezi le $p \in [0, 1]$ relatív teljesítményre:
$$p(\text{result}) = \begin{cases} \dfrac{\text{result}}{\max(\text{ThresholdResult}, 1)} \times 0.5 & \text{ha } \text{result} \le \text{ThresholdResult} \\[8pt] \dfrac{\text{result} - \text{ThresholdResult}}{\max(\text{MaxResult} - \text{ThresholdResult}, 1)} \times 0.5 + 0.5 & \text{ha } \text{result} > \text{ThresholdResult} \end{cases}$$
A normál megjelenítésnél ez $[0, 0.99]$-re van korlátozva (`maxCapped = true`), míg a belső domén-számításhoz `0..10000` egész értékre (`Round(p * 10000)`) skálázódik.

### 4.3 Domén-Pontszámok, Komplementer Súlyozás és Kezdő Tier
1. **Domén-pontszám ($d \in \{1..4\}$):**
   $$\text{Score}_d = \text{Round}\!\left(\frac{\sum_{w \in d} \text{perf}_w \cdot \text{weight}_{d,w}}{\sum_{w \in d} \text{weight}_{d,w}}\right) \in [0, 10000]$$
   A legalacsonyabb $\text{Score}_d$ értékű domén kapja a `WeakestScoreDomain` jelölést a kiértékelő képernyőn.
2. **Komplementer prioritási súlyok (a gyengébb képességek nagyobb súlyt kapnak az edzéstervben):**
   $$\text{comp}_d = \left(\frac{10000 - \text{Score}_d}{10000}\right)^c \quad (c = 1)$$
   Normalizálás után ($\text{normComp}_d = \text{comp}_d / \sum_j \text{comp}_j$) ez adja a négy kognitív terület edzéstervbeli arányát:
   $$\text{Weight}_d = \text{PersonalisationPercentage} \cdot \text{normComp}_d + (1 - \text{PersonalisationPercentage}) \cdot \text{predefined}_d$$
3. **Kezdő nehézségi kategória (`Easy` / `Medium` / `Hard`):**
   A 4 domén átlagos relatív teljesítményét ($\text{avg} \in [0, 1]$) veti össze a `dynamic_balancing_initial_thresholds` (`[t_0, t_1]`, alapértelmezetten `[0, 1]`) küszöbökkel:
   - $\text{avg} < t_0 \implies \text{Easy}$ (`2xx` workout ID-k)
   - $t_0 \le \text{avg} \le t_1 \implies \text{Medium}$ (`1xx` workout ID-k)
   - $\text{avg} > t_1 \implies \text{Hard}$ (`3xx` workout ID-k)

### 4.4 Ciklus- és Napi Edzés-Allokáció (Session Pipeline)
- **Intenzitási szintek:**
  - *1. ciklus (bevezető):* 4 ülés (session), ülésenként 5 gyakorlat, 4 napos ciklus.
  - *Normál ciklusok (7 naposak):* `Easy` (18 ülés × 5 gyakorlat), `Normal` (22 ülés × 5 gyakorlat), `Intense` (21 ülés × 6 gyakorlat), `Max` (18 ülés × 8 gyakorlat).
- **Népszerűségi tölcsér (`WorkoutPopularityManager`):**
  - Az első 3 edzésen (`until_session: 3`) a teljes elérhető játékkészlet 100%-a, a 4–10. edzés között (`until_session: 10`) viszont a népszerűségi rangsor (`workout_group_ids_by_popularity`) **felső 30%-a** (de minimum 3 ingyenes gyakorlat) vesz részt a sorsolásban, hogy az új felhasználók a legnépszerűbb játékokkal találkozzanak először.
- **Gyakorlatok súlyozása és elosztása (`DistributeWorkouts`):**
  - Minden engedélyezett (nem kizárt és nem zárolt) $w$ gyakorlat célsúlya:
    $$\text{weight}_w = \sum_{d=1}^{4} \left(\text{normDomainSetting}_d \times \frac{\text{domainWeight}_{d,w}}{100}\right)$$
  - Egyetlen ülésen belül ugyanaz a játék legfeljebb **`workout_repeat_factor = 2`** alkalommal szerepelhet.
- **"Szendvics" sorrendezés (`OrderWorkoutsInSession`):**
  - Az ülésbe bekerült gyakorlatokat a rendszer a felhasználó legutóbbi hisztogram-teljesítménye szerint csökkenő sorrendbe rendezi, majd felváltva elölről (legerősebb / legismerősebb) és hátulról (leggyengébb / legnehezebb) tölti fel a pozíciókat. Így az edzés sikerélménnyel indul és zárul, a legnehezebb feladatok pedig középre kerülnek.

### 4.5 Zárt Hurkú (Closed-Loop) Nehézségszabályozás és Célkitűzés
1. **Kezdőszint-elévülés kihagyás után (`WorkoutDefaultStartDifficultyCalculator`):**
   - Ha a játékos több napig nem játszott egy adott játékkal (`days` eltelt napok száma), a kezdőszint csökken a legmagasabb elért szint (`ReachedDifficulty`) arányában (`0 nap → 0%`, `1+ nap → 5%`, `7+ nap → 10%`, `30+ nap → 20%`):
     $$\text{decay} = \lceil \text{factor}(\text{days}) \times \text{ReachedDifficulty} \rceil$$
     $$\text{StartDifficulty} = \min\!\big(\max(\text{LastCurrentDifficulty} - \text{decay},\ 0),\ \text{ReachedDifficulty}\big)$$
2. **Személyes célpontszám (`DefaultGoalCalculator`):**
   - Minden gyakorlat előtt kiszámítja a megdöntendő célpontszámot:
     - **Trend-előrejelzés:** Lineáris regresszió a legutóbbi **4** lejátszás pontszámaira (`NextPredictedResult()`).
     - **Stabil csúcs:** A legutóbbi **25** lejátszás **5. legjobb** eredménye (`fifthBest`).
     - $$\text{Goal} = \max(\text{predicted},\ \text{fifthBest})$$ (Ha még nincs előzmény: az 50. percentilis `ThresholdResult` 10%-a).
3. **Edzés utáni kategória-váltás (`Easy` ↔ `Medium` ↔ `Hard`, `NNBasePostWorkoutMediator`):**
   - Minden gyakorlat végén összeveti az elért pontosságot (`accuracy`) a játékcsoportra jellemző `[low, high]` küszöbökkel (alapértelmezett `[0.30, 0.90]`, egyes játékoknál egyedi, pl. Memobox `[0.60, 0.90]`, FormFever `[0.70, 0.975]`):
     - Ha $\text{accuracy} \le \text{low}$ és nem `Easy` módban van $\implies$ visszaléptetés (`-1`: `Hard → Medium → Easy`).
     - Ha $\text{accuracy} \ge \text{high}$ és nem `Hard` módban van $\implies$ szintlépés (`+1`: `Easy → Medium → Hard`).
   - Ha a felhasználó az **"Automatikus"** (*"Don't ask me"*) módot választotta, a váltás azonnal megtörténik; ha a **"Kérdezz meg"** (*"Ask me"*) módot, akkor megjelenik a `ReviewWorkoutCard` jóváhagyó kártya (és a következő alkalommal egy `Followup` ellenőrző kártya, amellyel visszavonható a módosítás).
4. **Agyszint (`BrainLevelVO`, `1..20`):**
   A teljesített ciklusok száma (`cycleId`) alapján lépcsőzetesen lassuló görbével nő:
   $$\text{BrainLevel}(\text{cycleId}) = \begin{cases} 0 & \text{cycleId} < 1 \\ \text{cycleId} & 1 \le \text{cycleId} \le 9 \\ 10 + \lfloor(\text{cycleId} - 10)/2\rfloor & 10 \le \text{cycleId} \le 17 \\ 14 + \lfloor(\text{cycleId} - 18)/3\rfloor & 18 \le \text{cycleId} \le 29 \\ 18 + \lfloor(\text{cycleId} - 30)/10\rfloor & 30 \le \text{cycleId} \le 49 \\ 20 & \text{cycleId} \ge 50 \end{cases}$$
5. **Adaptív emlékeztetők (`AdaptiveTrainingReminderManager`):**
   - Külön vizsgálja a hétköznapi (H–P) és hétvégi (Szo–V) tényleges edzésidőpontokat (`6:00–24:00` között). Ha a felhasználó szokásos játékideje több mint `±10` perccel eltér a beállított értesítéstől, automatikusan hozzáigazítja az ébresztőt, az adott napi edzés elvégzése után pedig törli az aznapi hátralévő értesítést.

---

## 5. UI/UX Architektúra, Képernyőfolyamatok és Design System

### 5.1 Képernyőfolyamatok (User Flows)

```mermaid
flowchart TD
    Splash["Indítás & Deep Link (Splash)"] --> Inactivity{"90+ napja inaktív?"}
    Inactivity -- Igen --> ReOnboard["Re-Onboarding (Új felmérés vagy Folytatás)"]
    Inactivity -- Nem --> AuthCheck{"Bejelentkezve?"}
    AuthCheck -- Nem --> Welcome["Welcome (Videó háttér + Nyelv)"]
    Welcome --> Survey["Onboarding Kérdőív & Videó"]
    Survey --> Auth["Regisztráció / Passkey / OAuth + Korhatár (13+)"]
    Auth --> Consent["Adatvédelmi és Egészségügyi Hozzájárulás"]
    Consent --> BaseAssess["Alap Szintfelmérő (4 vagy 5 játék + CFQ)"]
    BaseAssess --> Report["Felmérési Jelentés (Erősségek / Gyengeségek)"]
    Report --> Setup["Ciklus Beállítása (Akadálymentesítés, Intenzitás, Emlékeztető, Autonómia)"]
    Setup --> MainTabs["5-Füles Főképernyő (Main Shell)"]
    AuthCheck -- Igen --> MainTabs
```

1. **5-Füles Főnavigáció (`BottomNavigationView`):**
   - **Edzés (`Training` / Dashboard):** Interaktív vizuális történet (`DashboardStoryAnimation`, 34 Lottie animációs fejezet), aktuális Agyszint (`1..20`), valamint alul a `SessionProgressFooter` az aktuális napi edzés gyakorlataival és az *"Indítás / Folytatás"* gombbal.
   - **Extrák (`Extras` / Mini-Teasers & NeuroBoosters):** Rövid kognitív és életmódbeli hangos/animált leckék és interaktív kvízek 10 kategóriában (*Test, Elme, Kognitív egészség, Hangulat, Motiváció, Alvás, stb.*).
   - **Prémium (`Premium`):** Előfizetési csomagok és családi csomag kezelése.
   - **Kiértékelés (`Evaluation`):** Két al-fül:
     - *Teljesítmény:* Interaktív domén-grafikonok (`SkiaSharp` alapú `DomainChart` és `DomainEvaluationChart` korcsoport-összehasonlítással), pontszámgörbék (`LineChart`) és heti aktivitási naptár (`WeeklyCalendarView`).
     - *Eredmények (`Achievements`):* Globális jelvények és mérföldkövek.
   - **Profil (`Profile`):** Fiókadatok, Passkey kezelés, **Edzésterv szerkesztése (`EditCycleActivity`)** (domén-csúszkák, intenzitás, színtévesztés/diszkalkulia kapcsolók, sötét mód, emlékeztetők), adatvédelmi beállítások, adatexport.

2. **Edzés Végrehajtási Ciklus (Workout Loop):**
   - **Pre-Workout képernyő:** Gyakorlat leírása, érintett kognitív domének diagramja, nehézségi szintválasztó csúszka (`GradientSeekBar`), szintlépés-előrejelző (`WorkoutSuccessPredictor`), Tanuló mód (`Learning Mode`) kapcsoló, valamint gyakorlatcsere lehetőség.
   - **Játék (`ExerciseActivity`):** Teljes képernyős 2D vászon, betöltő animációval (`brain_zoom.json`), felül a natív HUD sávval (`HudTimeLeftView` középen, pontszám, balra aktuális/max szint és jó/rossz sorozat sávok, jobbra eltelt idő és Szünet/Stop/Oktató/Súgó gombok).
   - **Post-Workout képernyő:** Tűzijáték animáció (`FireworksPortrait`), majd görgethető kártyasor:
     1. Dinamikus nehézség-visszajelző kártya (`ReviewWorkoutCard` / `Followup` / 4-arcú `ChallengeFeedbackCard`)
     2. Sebességmérő stílusú pontszámkártya (`ScoreSpeedometer`) a személyes célpontszámmal összevetve
     3. Pontosság (`Accuracy`) és Reakcióidő (`ReactionTime`) kártyák
     4. Korcsoport-összehasonlító és Highscore lista kártyák
     5. Heti naptár és elért jelvények, alul a `SessionProgressFooter` a következő gyakorlat indításához.
   - **Post-Session képernyő (a napi 5–8 gyakorlat végén):** Ünneplő animáció, frissített Agyszint, a napi edzés legjobb eredményeinek (`Legjobb pontosság`, `Legnagyobb fejlődés`, `Legjobb reakcióidő`) díjazása.

3. **Főképernyő Widgetek:**
   - **2×2 Állapot Widget (`CurrentStateWidget`):** Aktuális szint/edzés, fókuszált kognitív domén és a következő gyakorlat neve/ikonja.
   - **4×2 Napi Booster Widget (`DailyBoosterWidget`):** A nap kognitív/életmód tippje görgethető lépéslistával.

### 5.2 Vizuális Design System (Színpaletta és Tipográfia)
- **Tipográfia:** **Gilroy** betűcsalád (`Regular`, `Medium` [alapértelmezett], `SemiBold` [gombok], `Bold`, `Italic`) + `Roboto Medium Numbers` a HUD számlálókhoz.
- **Alap Színpaletta:**
  - *Elsődleges márkaszínek:* `colorPrimary = #8DD5E7`, `colorAccent = #0D77B5`, elsődleges gombszínátmenet: `#168CCF → #0C6CA3`.
  - *Felületek (Világos / Sötét mód):* Háttér `#F5F7FA` / `#052937`, Kártya `#FFFFFF` / `#052937`, Szöveg `#425278` (címsor) és `#537597` (tartalom).
- **Kognitív Domén Színkódok:**
  - **Sebesség (Domain 1):** `#F8C050` (halvány háttér: `#FDF2DC`)
  - **Következtetés (Domain 2):** `#79E0D6` (halvány háttér: `#E4F8F6`)
  - **Figyelem (Domain 3):** `#9275DF` (halvány háttér: `#E9E3F8`)
  - **Memória (Domain 4):** `#66BBD8` (halvány háttér: `#E0F1F7`)
  - **CFQ Alskálák:** `101` Feledékenység `#B04A87`, `102` Elterelhetőség `#96BD62`, `103` Hibázás `#E36959`.
  - **HUD visszajelző színek:** Helyes `#7ED321` (zöld), Figyelmeztetés `#F5A623` (narancs), Hiba `#D32125` (piros).

---

## 6. Megvalósítási Ütemterv (Hogyan építsd fel lépésről lépésre)

Ha saját kódbázissal szeretnéd felépíteni ezt a rendszert, az alábbi 6 fejlesztési fázisban érdemes haladni:

1. **1. Fázis — Adatmodell és Konfigurációs Motor:**
   - Hozd létre a lokális SQLite adatbázis sémát (`workout_results`, `domain_scores`, `statistics`, `cycles`, `sessions`) és a JSON-betöltőt, amely beolvassa a `TrainingConfig.json` katalógust és a szintleíró (`levels[]`) JSON fájlokat.
2. **2. Fázis — Közös 2D `ExerciseEngine` és HUD:**
   - Implementáld a 10-állapotú `StateMachine`-t, a `BaseExerciseModel` pontozó/szorzó/szintléptető logikáját, a `TimeBasedTerminator` (90s) és `PracticeTerminator` osztályokat, valamint a 2D játékvászon fölé rétegzett egységes HUD-ot.
3. **3. Fázis — Alap Játékkészlet (4 Domén × 1–2 Játék):**
   - Elsőként a 4 alap szintfelmérő és tréningjátékot érdemes megírni a közös motorra:
     - *Memória:* `PathFinder` (és `PathFinderReverse`) + `Memoflow` (N-back)
     - *Figyelem:* `QuantumLeap` (Flanker) + `ColorCraze` (Stroop)
     - *Következtetés:* `Rotator` (Mentális forgatás) + `FormFusion`
     - *Sebesség:* `Symbolism` (DSST) + `MathBlitz`
   - Ezután fokozatosan bővíthető a katalógus a 3. fejezetben részletezett további 30+ játékkal.
4. **4. Fázis — Személyre Szabási és Edzéstervező Algoritmusok:**
   - Implementáld a 4. fejezet képleteit: `WorkoutHistogramVO` (szakaszosan lineáris normalizáció), `DomainScoreVO` (komplementer súlyozás), `DistributeWorkouts` + `OrderWorkoutsInSession` (szendvics-sorrendezés), `WorkoutDefaultStartDifficultyCalculator` (elévülés), `DefaultGoalCalculator` (lineáris regresszió + Top-5/25) és az edzés utáni `[low, high]` pontossági küszöbellenőrzést.
5. **5. Fázis — Natív UI Képernyők és Grafikonok:**
   - Építsd fel az 5-füles főképernyőt, az Onboarding + Szintfelmérő varázslót, a Pre-Workout / Post-Workout kártyafolyamatot (`ScoreSpeedometer`, `DomainChart`, `WeeklyCalendarView`) és az `EditCycle` beállítóképernyőt.
6. **6. Fázis — Értesítések, Widgetek és Backend Szinkronizáció:**
   - Integráld az adaptív emlékeztetőket (`±10` perces szokásfigyeléssel), a főképernyő widgeteket és az offline-first eredmény-szinkronizációt.
