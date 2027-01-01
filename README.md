# AccountFlow

**Könyvelői ügyfél- és feladatkezelő webalkalmazás**

Az AccountFlow célja a könyvelői munkafolyamatok támogatása: az ügyféladatok, havi könyvelési díjak, feladatok és határidők központi nyilvántartása. A rendszer nem végez könyvelési vagy adóbevallási műveleteket.

## Funkciók

- Áttekintő vezérlőpult: ügyfelek, aktív ügyfelek, nyitott feladatok és aktív ügyfelek havi díjainak összege.
- Ügyfelek felvitele, módosítása, törlése, keresése és szűrése.
- Feladatok kezelése, prioritás és állapot megadása.
- Határidők csoportosítása és követése.
- JWT-alapú bejelentkezés és kijelentkezés.
- Reszponzív felhasználói felület.

## Technológiák és rendszerkövetelmények

| Összetevő | Technológia / verzió |
|---|---|
| Backend | C#, ASP.NET Core Web API, .NET 10 |
| Frontend | HTML5, CSS3, natív JavaScript |
| Adatbázis | MySQL Server (fejlesztés során: 26.10.0) |
| MySqlConnector | 3.1.0 |
| Microsoft.AspNetCore.Authentication.JwtBearer | 10.0.16 |
| Microsoft.AspNetCore.OpenApi | 10.0.16 |
| Microsoft.Bcl.Cryptography | 10.0.16 |
| Frontend helyi kiszolgáló | Node.js, npm, http-server 14.1.1 |
| Verziókezelés | Git, GitHub |

A fejlesztés Windows alatt történt. Szükséges a stabil .NET 10 SDK (a `global.json` 10.0.100 verziótól a legújabb telepített 10.0-s feature band használatát engedi), működő MySQL Server, Node.js és npm, Git, valamint korszerű böngésző. A Visual Studio és a MySQL Workbench opcionális fejlesztői eszközök. A parancsok Windows CMD-re vonatkoznak, kivéve ahol PowerShell szerepel.

## Rendszerarchitektúra

A böngészőben futó frontend HTTPS-en, REST API-hívásokkal és JSON adatokkal kommunikál a backenddel. A backend paraméterezett SQL-parancsokkal éri el a MySQL adatbázist. A védett végpontokhoz Bearer token szükséges.

## Telepítés és indítás

### 1. Repository klónozása

```cmd
git clone https://github.com/ZsomborIZ/Financeisimportant.git
cd Financeisimportant
```

### 2. Adatbázis importálása

Indítsuk el a MySQL Servert. A `Database/accountflow.sql` fájl az `accountflow` adatbázis és a három tábla szerkezetét tartalmazza, mintaadatok nélkül.

**Figyelem:** a dump DROP TABLE utasításokat tartalmaz. Csak friss vagy kifejezetten erre szánt adatbázisba importáljuk; meglévő adatok törlődhetnek.

MySQL Workbenchben nyissuk meg a fájlt és futtassuk az egész SQL scriptet adminisztrátori kapcsolattal. Alternatív megoldás CMD-ben, ha a mysql kliens elérhető a PATH-ban:

```cmd
mysql -u root -p < Database\accountflow.sql
```

Hozzunk létre külön, korlátozott jogosultságú adatbázis-felhasználót. Az alábbi jelszóhelyőrzőt cseréljük saját erős jelszóra, majd futtassuk MySQL-ben:

```sql
CREATE USER 'accountflow_app'@'localhost' IDENTIFIED BY 'SAJAT_DB_JELSZO';
GRANT SELECT, INSERT, UPDATE, DELETE ON accountflow.* TO 'accountflow_app'@'localhost';
```

Ha a felhasználó már létezik, ne hozzuk létre ismét; ellenőrizzük a jogosultságait és a jelszavát. Az alkalmazás ne root felhasználóval fusson.

### 3. Titkos konfiguráció

A `Financeisimportant_backend/appsettings.json` üres konfigurációs mintát tartalmaz. A valódi értékeket fejlesztési környezetben a .NET User Secrets tárolóban adjuk meg.

Generáljunk legalább 32 véletlen bájtból álló Base64 JWT-kulcsot PowerShellben:

```powershell
$bytes = New-Object byte[] 32
$rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
$rng.GetBytes($bytes)
[Convert]::ToBase64String($bytes)
$rng.Dispose()
```

A projekt gyökérmappájából CMD-ben futtassuk az alábbi parancsokat. A nagybetűs helyőrzőket saját értékekre kell cserélni; a példák nem valódi titkok. Speciális karaktereket tartalmazó jelszavaknál célszerű a Visual Studio Manage User Secrets JSON-szerkesztőjét használni a parancssori idézőjelezési problémák elkerülésére.

```cmd
dotnet user-secrets set "ConnectionStrings:DefaultConnection" "Server=localhost;Port=3306;Database=accountflow;User ID=accountflow_app;Password=SAJAT_DB_JELSZO;" --project Financeisimportant_backend
dotnet user-secrets set "Jwt:Key" "GENERALT_BASE64_KULCS" --project Financeisimportant_backend
dotnet user-secrets set "Jwt:Issuer" "AccountFlow" --project Financeisimportant_backend
dotnet user-secrets set "Jwt:Audience" "AccountFlowFrontend" --project Financeisimportant_backend
dotnet user-secrets set "Jwt:ExpirationMinutes" "30" --project Financeisimportant_backend
dotnet user-secrets set "Admin:Password" "SAJAT_EROS_ADMIN_JELSZO" --project Financeisimportant_backend
```

| Beállítás | Jelentés |
|---|---|
| ConnectionStrings:DefaultConnection | MySQL kapcsolati szöveg |
| Jwt:Key | Base64 kódolt, legalább 256 bites aláírókulcs |
| Jwt:Issuer | Token kibocsátója, nem üres érték |
| Jwt:Audience | Token célközönsége, nem üres érték |
| Jwt:ExpirationMinutes | Token élettartama percben; alapérték 60, a fenti példa 30 |
| Admin:Password | Első adminfiók jelszava, 12–128 karakter |

Friss, üres `users` táblánál az alkalmazás induláskor létrehozza az `admin` felhasználót. Hiányzó vagy nem megfelelő hosszúságú adminjelszó esetén az indulás leáll. Ha a `users` tábla már tartalmaz rekordot, az inicializáló nem hoz létre új fiókot és nem írja felül a meglévő jelszót.

A User Secrets fejlesztési célú helyi konfiguráció, nem éles titoktároló. Jelszót vagy JWT-kulcsot ne commitoljunk.

### 4. Backend indítása

A repository gyökérmappájából:

```cmd
dotnet --version
dotnet restore Financeisimportant_backend
dotnet build Financeisimportant_backend
dotnet dev-certs https --trust
set ASPNETCORE_ENVIRONMENT=Development
dotnet run --project Financeisimportant_backend --no-launch-profile --urls "https://localhost:7123"
```

A fejlesztői HTTPS-tanúsítvány megbízhatóvá tételét szükség esetén hagyjuk jóvá. A backend terminálját hagyjuk futni. Alternatívaként Visual Studióból is indítható a HTTPS-profil használatával.

### 5. Frontend indítása

Új CMD-ablakban, a repository gyökérmappájából:

```cmd
cd Frontend
npx --yes http-server@14.1.1 -a 127.0.0.1 -p 5500 -c-1
```

Az első futtatás internetkapcsolatot igényelhet a csomag letöltéséhez. Nyissuk meg a böngészőben: http://localhost:5500

A frontend API-címe `https://localhost:7123/api`. A backend CORS-beállítása a `http://localhost:5500` eredetet engedélyezi, ezért az URL-eket pontosan így használjuk.

### 6. Első bejelentkezés

- Felhasználónév: `admin` (friss, üres adatbázis esetén).
- Jelszó: a saját `Admin:Password` konfigurációban megadott érték.

Friss adatbázisnál a vezérlőpult kezdetben üres. Először hozzunk létre egy tesztügyfelet, majd hozzá egy feladatot.

## Adatbázis

- `clients`: ügyféladatok és könyvelési díjak.
- `tasks`: feladatok, határidők, állapotok és prioritások.
- `users`: felhasználók és jelszóhashek.

Egy ügyfélhez nulla vagy több feladat tartozhat; minden feladat pontosan egy ügyfélhez kapcsolódik. A `tasks.client_id` idegen kulcs a `clients.id` mezőre hivatkozik. Feladatokkal rendelkező ügyfél törlését az adatbázis korlátozza (ON DELETE RESTRICT). A `users` tábla önálló.

![AccountFlow ER-diagram](Database/AccountFlow_ER.png)

[SQL dump](Database/accountflow.sql) · [ER-diagram SVG](Database/AccountFlow_ER.svg)

## REST API

| Metódus | Végpont | Funkció |
|---|---|---|
| POST | `/api/auth/login` | Bejelentkezés, JWT kiadása |
| GET | `/api/clients` | Ügyfelek listázása |
| POST | `/api/clients` | Ügyfél létrehozása |
| PUT | `/api/clients/{id}` | Ügyfél módosítása, a meg nem adott mezők megőrzésével |
| DELETE | `/api/clients/{id}` | Ügyfél törlése |
| GET | `/api/tasks` | Feladatok listázása |
| POST | `/api/tasks` | Feladat létrehozása |
| PUT | `/api/tasks/{id}` | Feladat módosítása |
| DELETE | `/api/tasks/{id}` | Feladat törlése |

Az ügyfél- és feladatvégpontok hitelesítést igényelnek: `Authorization: Bearer TOKEN`. A bejelentkezéshez JSON formátumban `username` és `password` mezőt kell küldeni. A sikeres válasz tartalmazza a tokent és annak lejáratát.

## Biztonsági megoldások

- ASP.NET Core Identity PasswordHasher használata a jelszavak tárolásához.
- JWT-aláírás, kibocsátó, célközönség és lejárat ellenőrzése.
- Bejelentkezési végpont: IP-címenként legfeljebb öt kérés egyperces fix időablakban; további kérésre HTTP 429 válasz.
- Paraméterezett SQL-parancsok és adatbázis-megszorítások.
- A frontend memóriában tartja a tokent; lejáratkor vagy kijelentkezéskor törli. A kézi kijelentkezés nem vonja vissza szerveroldalon a már kiadott tokent.

A jelenlegi változat helyi vizsgaprojekt, nem éles, többirodás szolgáltatás. Valódi ügyféladatok használata előtt további biztonsági és adatvédelmi ellenőrzés szükséges.

## Gyakori indítási problémák

| Probléma | Ellenőrzés |
|---|---|
| SDK nem található | `dotnet --list-sdks`, stabil .NET 10 SDK telepítése |
| Adatbázis-kapcsolati hiba | MySQL szolgáltatás, port, kapcsolati szöveg, jogosultságok |
| `users` tábla hiányzik | SQL dump teljes importálása friss adatbázisba |
| Adminjelszóhiba induláskor | Üres users táblánál 12–128 karakteres Admin:Password megadása |
| JWT konfigurációs hiba | Base64 kulcs, Issuer és Audience ellenőrzése |
| Frontend nem éri el az API-t | Backend futása, HTTPS-tanúsítvány, pontos localhost címek és portok |
| HTTP 429 bejelentkezéskor | Várjunk az egyperces időablak lejártáig |

## Repository szerkezete

```text
Financeisimportant/
├── Financeisimportant_backend/  # Backend forráskód
├── Frontend/                    # HTML, CSS, JavaScript
├── Database/                    # SQL dump és ER-diagram
├── global.json                  # .NET SDK konfiguráció
└── README.md                    # Projekt- és indítási útmutató
```

## Dokumentáció és tesztelés

A részletes projektdokumentáció, felhasználói útmutató és manuális tesztesetek eredményei a végleges leadási csomag részei lesznek. A hivatkozásokat a végleges fájlok elkészítése után kell hozzáadni. A telepítési útmutató teljes, tiszta környezetben történő ellenőrzése még hátravan.

## Projektcsapat

Zsombor és Dávid – szoftverfejlesztő és -tesztelő vizsgaprojekt. A tényleges egyéni hozzájárulásokat a végleges projektdokumentáció ismerteti.
