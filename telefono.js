/* Le API del telefono sono facoltative. Il resto della guida funziona anche
   quando il browser le disattiva o l’utente nega il permesso. */
(() => {
  'use strict';
  if (typeof window.Roma?.follow === 'function' && typeof window.Roma?.speak === 'function') return;
  const send = (event, value = '') => window.onNative?.(event, value);
  let visible = !document.hidden;

  // Pronuncia dell’edizione Android. Le correzioni riguardano solo la voce.
  const numeri = 'I II III IV V VI VII VIII IX X XI XII XIII XIV XV XVI XVII XVIII XIX XX XXI XXII XXIII'.split(' ');
  const ordinali = ('primo secondo terzo quarto quinto sesto settimo ottavo nono decimo undicesimo ' +
    'dodicesimo tredicesimo quattordicesimo quindicesimo sedicesimo diciassettesimo diciottesimo ' +
    'diciannovesimo ventesimo ventunesimo ventiduesimo ventitreesimo').split(' ');
  const nomi = 'Adriano|Alberico|Alessandro|Amedeo|Anastasio|Arrigo|Benedetto|Bonifacio|Calisto|Callisto|' +
    'Carlo|Clemente|Costantino|Emanuele|Enrico|Eugenio|Federico|Ferraris|Filippo|Francesco|Gelasio|' +
    'Giorgio|Giovanni|Giulio|Gregorio|Innocenzo|Leone|Leopoldo|Lucio|Ludovico|Luigi|Manfredo|' +
    'Marcello|Martino|Napoleone|Nicolò|Niccolò|Onorio|Pandolfo|Paolo|Pasquale|Pelagio|Petar|Pio|' +
    'Ramses|Saccopastore|Sergio|Servilio|Silvestro|Sisto|Umberto|Urbano|Valentiniano';
  const numero = new RegExp('\\b(' + nomi + ') ([IVX]+)\\b|\\b([IVX]+)(?= secolo\\b)', 'g');
  function pronuncia(text) {
    return text.replace(/Viale XXI Aprile/g, 'Viale ventuno Aprile')
      .replace(/Ponte XXVIII Ottobre/g, 'Ponte ventotto Ottobre')
      .replace(/XVII Olimpiade/g, 'diciassettesima Olimpiade')
      .replace(/VII Coorte/g, 'settima Coorte')
      .replace(/V e VI dinastia/g, 'quinta e sesta dinastia')
      .replace(/I XXV della Campagna/g, 'I venticinque della Campagna')
      .replace(/Alcara LI Fusi/g, 'Alcara li Fusi')
      .replace(/Nicolo' /g, 'Nicolò ')
      .replace(/il III e il IV secolo/g, 'il terzo e il quarto secolo')
      .replace(/Secolo XIX/g, 'Secolo diciannovesimo')
      .replace(numero, (t, nome, re, secolo) => {
        const ord = ordinali[numeri.indexOf(re || secolo)];
        return ord ? (nome ? nome + ' ' : '') + ord : t;
      });
  }

  // Non tutti i sintetizzatori mobili arrivano alla fine dei testi lunghi.
  function frasi(text) {
    const parts = [];
    let rest = text.trim();
    while (rest.length > 155) {
      const start = rest.slice(0, 156);
      let cut = Math.max(...['. ', '? ', '! ', '» '].map(s => start.lastIndexOf(s) + 1));
      if (cut < 48) {
        cut = Math.max(...[', ', '; ', ': '].map(s => start.lastIndexOf(s) + 1));
        if (cut < 64) cut = start.lastIndexOf(' ');
      }
      if (cut < 1) cut = 155;
      parts.push(rest.slice(0, cut));
      rest = rest.slice(cut).trimStart();
    }
    if (rest) parts.push(rest);
    return parts;
  }

  const synth = window.speechSynthesis;
  const noVoice = 'Voce italiana non disponibile. Installa una voce italiana sul dispositivo e riapri la guida.';
  const noAudio = 'Il browser non ha avviato la lettura. Tocca Ascolta per riprovare.';
  let active = null, allowedOnline = false;

  function italiano() {
    try {
      const choices = synth?.getVoices().filter(v => /^it([-_]|$)/i.test(v.lang)) || [];
      const score = v => (v.localService ? 4 : 0) + (/^it[-_]IT$/i.test(v.lang) ? 2 : 0) + (v.default ? 1 : 0);
      return choices.sort((a, b) => score(b) - score(a))[0];
    } catch (_) {}
  }
  // Il primo getVoices può restituire un elenco ancora vuoto.
  italiano();

  function finish(task, error = '', cancel = false) {
    if (active !== task) return;
    active = null;
    clearTimeout(task.timer);
    if (task.ready) synth?.removeEventListener?.('voiceschanged', task.ready);
    if (cancel) {
      try { synth?.cancel(); } catch (_) {}
    }
    if (!task.prime) send(error ? 'voiceError' : 'ended', error);
  }
  function stop() {
    if (active) finish(active, '', true);
  }
  function read(task, voice) {
    if (task !== active) return;
    clearTimeout(task.timer);
    if (!task.parts.length) return finish(task);
    try {
      const u = task.utterance = new SpeechSynthesisUtterance(task.parts.shift());
      u.voice = voice;
      u.lang = voice.lang.replace('_', '-');
      u.rate = 0.96;
      if (task.prime) u.volume = 0;
      const current = () => task === active && task.utterance === u;
      u.onend = () => { if (current()) read(task, voice); };
      u.onerror = e => {
        if (!current()) return;
        const hint = e.error === 'network' ? 'La voce scelta richiede una connessione.' :
          /voice-unavailable|language-unavailable/.test(e.error) ? noVoice : noAudio;
        finish(task, hint, true);
      };
      // Alcuni browser bloccano la riproduzione automatica senza inviare errori.
      const guard = ms => {
        clearTimeout(task.timer);
        task.timer = setTimeout(() => { if (current()) finish(task, noAudio, true); }, ms);
      };
      guard(task.prime ? 2000 : 10000);
      u.onstart = () => { if (current() && !task.prime) guard(45000); };
      if (synth.paused) synth.resume();
      synth.speak(u);
    } catch (_) { finish(task, noAudio, true); }
  }
  function speak(text) {
    stop();
    if (!visible) return send('ended');
    if (!synth || !window.SpeechSynthesisUtterance) return send('voiceError', noVoice);
    const task = active = {parts: frasi(pronuncia(text))};
    function start(voice) {
      if (active !== task) return;
      clearTimeout(task.timer);
      if (task.ready) synth.removeEventListener?.('voiceschanged', task.ready);
      if (!voice) return finish(task, noVoice);
      if (!voice.localService && !allowedOnline) {
        if (navigator.onLine === false) return finish(task, 'Non trovo una voce italiana offline. Installa una voce sul dispositivo o riconnettiti.');
        allowedOnline = window.confirm('Il browser offre solo voci italiane che potrebbero usare Internet. Il fornitore della voce potrebbe ricevere il testo, compreso il nome della via. Consentire la lettura anche in Passeggiata fino alla chiusura o al ricaricamento della pagina?');
        if (!allowedOnline) return finish(task, 'Lettura disattivata. Per ascoltare senza Internet installa una voce italiana sul dispositivo.');
      }
      read(task, voice);
    }
    const voice = italiano();
    if (voice) return start(voice);
    task.ready = () => { const v = italiano(); if (v) start(v); };
    synth.addEventListener?.('voiceschanged', task.ready);
    task.timer = setTimeout(() => start(italiano()), 1800);
  }

  // Una breve inizializzazione locale e muta durante il tocco su Passeggiata
  // permette l’avvio delle letture successive nei browser che richiedono il gesto.
  function prime() {
    const voice = italiano();
    if (active || !visible || !voice?.localService) return;
    read(active = {prime: true, parts: ['Passeggiata']}, voice);
  }

  let awake = false, lock = null, requesting = false;
  async function screen() {
    if (!awake || !visible) {
      const old = lock;
      lock = null;
      try { await old?.release(); } catch (_) {}
      return;
    }
    if (requesting || lock || !navigator.wakeLock?.request) return;
    requesting = true;
    try {
      const next = await navigator.wakeLock.request('screen');
      if (!awake || !visible) await next.release();
      else {
        lock = next;
        next.addEventListener('release', () => { if (lock === next) lock = null; }, {once: true});
      }
    } catch (_) { /* Lo schermo può spegnersi col risparmio energetico. */ }
    finally { requesting = false; }
  }
  function keepOn(on) {
    awake = on;
    if (on) prime();
    else if (active?.prime) stop();
    screen();
  }

  // La posizione rimane in memoria. Il codice progressivo esclude i risultati
  // consegnati dopo un cambio di modalità o il ritorno in primo piano.
  let following = false, watch = null, generation = 0, timeout, transient;
  function pauseGPS() {
    generation++;
    clearTimeout(timeout);
    clearTimeout(transient);
    transient = null;
    if (watch !== null) {
      try { navigator.geolocation.clearWatch(watch); } catch (_) {}
      watch = null;
    }
  }
  function follow(on) {
    pauseGPS();
    following = on;
    if (!on || !visible) return;
    const id = generation;
    let last = 0, warned = false;
    function waiting() {
      if (generation !== id || warned) return;
      warned = true;
      send('waiting');
      send('message', 'In attesa del GPS. Controlla che la localizzazione sia attiva o prova all’aperto.');
    }
    function failed(reason) {
      if (generation !== id) return;
      if (reason?.code === 1 || reason?.name === 'SecurityError') {
        send('denied', 'Consenti al sito di usare la posizione, poi tocca di nuovo il mirino.');
      } else if (reason?.code === 2) {
        // Al cambio di sensore è possibile ricevere POSITION_UNAVAILABLE
        // pochi istanti prima di una misura valida.
        if (!warned && transient == null) transient = setTimeout(waiting, 800);
      } else if (reason?.code === 3) {
        waiting();
      } else {
        send('cancelled');
        send('message', 'Posizione non disponibile. Apri la guida in Safari o Chrome su HTTPS.');
      }
    }
    function fix(p) {
      if (generation !== id || !p?.coords) return;
      const {latitude, longitude, accuracy} = p.coords, t = p.timestamp;
      const age = Date.now() - t;
      if (!Number.isFinite(t) || age > 20000 || age < -2000 || t <= last) return;
      if (!Number.isFinite(latitude) || !Number.isFinite(longitude) ||
          Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return;
      const error = Number.isFinite(accuracy) && accuracy > 0 ? accuracy : 0;
      last = t;
      warned = false;
      clearTimeout(transient);
      transient = null;
      clearTimeout(timeout);
      timeout = setTimeout(waiting, 30000);
      send('fix', [latitude, longitude, error, error ? 0 : 1].join(','));
    }
    try {
      timeout = setTimeout(waiting, 20000);
      watch = navigator.geolocation.watchPosition(fix, failed, {
        enableHighAccuracy: true, maximumAge: 0, timeout: 30000
      });
    } catch (e) {
      // Lascia terminare l’aggiornamento dell’interfaccia prima dell’avviso.
      Promise.resolve().then(() => failed(e));
    }
  }
  function settings() {
    const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    send('message', ios ? 'In Impostazioni, apri Privacy e sicurezza → Localizzazione. Consenti la posizione per Safari o per la guida.' :
      'Apri le impostazioni del sito nel browser e consenti la posizione. Controlla anche i permessi del browser sul dispositivo.');
  }
  function visibility(on) {
    if (visible === on) return;
    visible = on;
    screen();
    if (!visible) {
      pauseGPS();
      stop();
      if (following) send('waiting');
    } else if (following) follow(true);
  }
  document.addEventListener('visibilitychange', () => visibility(!document.hidden));
  window.addEventListener('pagehide', () => visibility(false));
  window.addEventListener('pageshow', () => visibility(!document.hidden));
  window.Roma = {speak, stop, follow, keepOn, settings};
})();
