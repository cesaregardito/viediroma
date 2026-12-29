# Vie di Roma

Guida web installabile per esplorare i nomi delle strade e delle piazze di Roma. Contiene **16.521 schede**, compresi i profili biografici, i confronti con il Viario e le fonti. Il porting deriva da Vie di Roma 1.16, con i racconti dell’edizione 1.15. Lo sviluppatore indicato nell’app è RD2.

## Installazione

Apri l’indirizzo HTTPS della guida nel browser del telefono. In **Installa** trovi le istruzioni per il tuo dispositivo e lo stato del download.

- **iPhone e iPad**. In Safari tocca Condividi → Aggiungi alla schermata Home. Attiva Apri come app web, se presente, e tocca Aggiungi.
- **Android**. In Chrome tocca Installa e conferma quando compare il pulsante di sistema. Puoi anche usare il menu ⋮ di Chrome e scegliere Installa app, talvolta sotto Installa e crea scorciatoia o Aggiungi a schermata Home.

Apri la guida dall’icona almeno una volta con la rete attiva. Prima di uscire verifica in **ⓘ → Installazione e mappa offline** che mappa e racconti siano disponibili. Il primo download è di circa 10 MB. Browser e app installata possono usare archivi separati. La rimozione dei dati del sito può cancellare i preferiti. [Guida di Apple](https://support.apple.com/it-it/guide/iphone/iphea86e5236/ios) · [Guida di Chrome](https://support.google.com/chrome/answer/9658361?hl=it&co=GENIE.Platform%3DAndroid)

## Sfogliare i racconti

**Racconti** si apre sui **Temi**. Qui trovi anche i confronti tra le didascalie del Viario e le altre fonti. **Dintorni** ordina le schede in base alla distanza dal centro della mappa. In **Zone** cerca un rione o un quartiere, poi sceglilo per leggerne le storie. La freccia in alto ti riporta all’elenco.

**A–Z** comprende tutte le schede, anche quelle prive di coordinate. Puoi digitare il nome della strada o scegliere l’iniziale, per esempio N per Piazza Navona e C per Via dei Coronari.

## Durante la passeggiata

Tocca la mappa o cerca per nome, zona o parola del racconto. Tocca il mirino per attivare il GPS. **Passeggiata** legge il racconto al cambio di strada dopo rilevamenti concordi. Ogni via viene letta una sola volta durante la passeggiata. Spostando la mappa a mano si interrompe il rilevamento. L’app mostra la stima quando il GPS è impreciso. Agli incroci e vicino agli edifici la via può essere sbagliata.

Lascia l’app in primo piano e lo schermo acceso. In background GPS e lettura si fermano. Il dispositivo può limitare la riproduzione automatica o spegnere lo schermo. In caso di blocco tocca **Ascolta**. Serve una voce italiana disponibile nel browser. La guida preferisce le voci locali e chiede il consenso prima di usare una voce potenzialmente online. Le fonti esterne richiedono una connessione.

Le ricerche, la selezione dei tracciati e il riconoscimento della strada avvengono sul dispositivo. Le richieste dei dati cartografici sono indipendenti dalla posizione. [Informativa](privacy.html).

## Pubblicazione e aggiornamenti

I file sono pronti per l’hosting statico con HTTPS. Si può pubblicare l’intera cartella su GitHub Pages da **Settings → Pages → Deploy from a branch → main → / (root)**. I percorsi sono relativi e il service worker si limita alla cartella della guida. Per esaminare la versione locale usa `python3 -m http.server 8000 --bind 127.0.0.1` e visita [localhost](http://127.0.0.1:8000/). L’apertura di index.html tramite file locale non fornisce le API necessarie.

Dopo ogni modifica ai file dell’app esegui `python3 strumenti/pubblica.py` e includi anche il file risorse.js rigenerato nello stesso commit. Al primo avvio il service worker controlla l’integrità dei file. L’aggiornamento diventa disponibile solo al termine del download. Finché non viene attivato resta valida la versione precedente. Chiudi tutte le schede e riapri la guida per usare l’aggiornamento oppure tocca Aggiorna quando proposto. I racconti vengono distribuiti con la webapp. Gli aggiornamenti editoriali Android in formato VDR113 restano separati.

Per rielaborare un’edizione dai dati Android si può usare Python 3.11 o successivo. Sostituisci il percorso della cartella assets in questi comandi. L’archivio dei testi è JSON compresso con gzip. Le geometrie sono rappresentate tramite differenze successive di coordinate intere, senza riduzione dei punti. Ogni gruppo di parti indicato in dati/indice.json si concatena in ordine prima della decompressione. L’implementazione di lettura è in archivio.js.

```sh
python3 strumenti/archivio.py /percorso/app/src/main/assets
python3 strumenti/pubblica.py
node tests/confronto.cjs --assets /percorso/app/src/main/assets
```

Per i test automatici servono Node.js 20 o successivo, Python, Playwright e Chromium. Se serve, imposta CHROMIUM_BIN al percorso dell’eseguibile. Il test dei permessi e della voce usa simulazioni. Il profilo iPhone in Chromium riproduce dimensioni e comandi tattili.

```sh
node tests/voce.cjs
node tests/racconti.cjs
node tests/mappa.cjs
python3 tests/mobile.py
python3 tests/passeggiata.py
python3 tests/aggiornamento.py
python3 tests/regressione.py
```

## Fonti e attribuzioni

- Geometrie, corrispondenze e mappa derivate dai dati © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), distribuite con [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Estratto [Geofabrik, Italia centrale](https://download.geofabrik.de/europe/italy/centro.html) del 24 dicembre 2026. Il database cartografico derivato è incluso nella cartella dati. I testi narrativi costituiscono un archivio distinto.
- [Viario di Roma Capitale](https://geoportale.comune.roma.it/sisto/viario) del 25 dicembre 2026 con integrazioni del 27 dicembre. Il progetto di origine riporta i fatti e i riferimenti amministrativi normalizzati e sintetizzati, con attribuzione [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.it) presunta in assenza di una licenza specifica dell’estratto.
- [Istat](https://www.istat.it/note-legali/), dati geografici e amministrativi rielaborati, CC BY 4.0. Dati biografici e geografici da [Wikidata](https://www.wikidata.org/wiki/Wikidata:Licensing), CC0. Alcuni abbinamenti e paragrafi sono automatici. Le informazioni possono contenere errori. Il progetto è indipendente da Roma Capitale.
- Caratteri [DM Sans](DMSans-LICENSE.txt) e [Lora](Lora-LICENSE.txt) con SIL Open Font License 1.1. Il file inflate.js include i moduli di decompressione di pako 1.0.11, con licenze e attribuzioni nel file, per i browser privi di DecompressionStream.
