# BANHALMI ART – fejlesztési döntések

Ez a dokumentum a megőrzendő döntéseket írja le, nem commitnapló. A kiinduló forrásfa az audit idején: `fd329112e6484dfe56ebd87b0fc1f8b8a1bcc2e9`. Nem tartalmaz privát konfigurációt, üzleti mellékletet vagy licencen túlmutató jogosultsági állítást.

## Az archívum feladata

Az ART időtálló művészeti életműarchívum, nem ajánlatkérő weboldal. A kiállítások, korszakok, könyvek, sajtó és alkotói összefüggések önállóan értelmezhetők. A kereskedelmi szolgáltatások a Professional oldalon maradnak; az Ébredésbe ezért nem kerül vissza eltávolított ajánlatkérő CTA. A fotótörténeti blog külön szerkesztői felület.

Az angol gyökér, a magyar `/hu/` és a német `/de-at/` ugyanazt a művészeti tényanyagot adja saját hangú, természetes nyelvezettel. A közös Person-entitás az ART kanonikus azonosítóját használja. Az esemény helyszíne, a sajtóhivatkozás és a szolgáltatási jelenlét nem telephely vagy azonossági kapcsolat.

## Forrás és közzétett állomány

A szerkesztett HTML a megjelenő tartalom alapja. Korábban a mainre visszaíró generátorok felülírták a kézi javításokat; erre ne térjünk vissza. A kiadás során az átmeneti Pages-csomag készíthet reszponzív képméreteket, optimalizálhatja a megjelenést, és generálhat gépi jogi állományt. Ez nem írhatja át a kanonikus szerkesztői forrást. Egyes tartalmi állításokhoz, korszakokhoz és dizájnverzióhoz a dedikált forrásadatok is ellenőrzési alapot adnak. A gyorsítótárazott stíluslapoknál a release token konzisztenciáját ellenőrizni kell.

## Galéria, képek és jogok

- Az Ébredésben a kiegészített és az archív képek együtt maradnak, az elfogadott háromnyelvű galéria- és lightbox-viselkedéssel, az érintett tartalmak megfelelő szerkesztői tájékoztatásával.
- Képszinten külön kezelendő a szerző, kredit, szerzői jog, licenc, felhasználási vagy licenckérési oldal, TDM-jogfenntartás és a kép-sitemap. A Google-feltérképezés nem old fel licencet. A CC BY-SA Commons-kép és a saját, védett mű nem csereszabatos.
- A JSON-LD-t, képtársításokat és sitemapet a kibocsátott fájlokon is ellenőrizzük. Egy később feltérképezett Google-jelentés nem cáfolja a friss javítást. A nyelvi alternatívák, canonical URL-ek és szöveg egyezzenek a kiadványban is.

## Böngésző és kiadás

A fotó és a tipográfia a fő vizuális elem. Az oldal működjön kis mobilon, nagy képernyőn és billentyűzettel; a fotó vagy a lightbox ne nyomja el a navigációt. A statisztikai sütiválasztásnak meg kell előznie az opcionális mérést, a kapcsolati kijelzés pedig ne duplikálja az adatot.

Szerkesztett tartalom → PR és natív vizuális/SEO tesztek → pontos kiadási archívum vizsgálata → Pages-kiadás → verziójelölő és többnyelvű éles oldalak. Az éles SHA és a tényleges HTML a bizonyíték. A Pages-kapu a publikus forrást és a közzétételre váró csomagot ellenőrzi, a kézzel feltöltött GitHub Release-mellékletet nem. Az archívum egyetlen kiadása sem lehet belső dokumentum vagy más projekt átadási helye; a célrepót, láthatóságot és anyagtípust minden feltöltés előtt külön ellenőrizni kell.
