(function(){

  const RACE_COUNT = 5;
  const STARTING_HORSES = 6;
  const MIN_HORSES = 6;
  const MAX_HORSES = 12;
  const TOP_N_PER_RACE = 4; // horses carried forward per race when building combinations
  const RESULT_COUNT = 10;

  const FIELDS = [
    { key:'hRaces',  label:'Races',  group:'HORSE',   placeholder:'#' },
    { key:'hWins',   label:'Wins',   group:'HORSE',   placeholder:'#' },
    { key:'hPlace2', label:'2nd',    group:'HORSE',   placeholder:'#' },
    { key:'hPlace3', label:'3rd',    group:'HORSE',   placeholder:'#' },
    { key:'tName',   label:'Trainer',group:'TRAINER', placeholder:'Trainer name', type:'combobox' },
    { key:'tRaces',  label:'Races',  group:'TRAINER', placeholder:'#' },
    { key:'tWins',   label:'Wins',   group:'TRAINER', placeholder:'#' },
    { key:'tPlace2', label:'2nd',    group:'TRAINER', placeholder:'#' },
    { key:'tPlace3', label:'3rd',    group:'TRAINER', placeholder:'#' },
    { key:'jName',   label:'Jockey', group:'JOCKEY',  placeholder:'Jockey name', type:'combobox' },
    { key:'jRaces',  label:'Races',  group:'JOCKEY',  placeholder:'#' },
    { key:'jWins',   label:'Wins',   group:'JOCKEY',  placeholder:'#' },
    { key:'jPlace2', label:'2nd',    group:'JOCKEY',  placeholder:'#' },
    { key:'jPlace3', label:'3rd',    group:'JOCKEY',  placeholder:'#' },
  ];

  // Races/Wins field keys behind each group's live win-rate readout.
  const GROUP_RATE_FIELDS = {
    HORSE:   { races:'hRaces', wins:'hWins' },
    JOCKEY:  { races:'jRaces', wins:'jWins' },
    TRAINER: { races:'tRaces', wins:'tWins' },
  };

  const container = document.getElementById('racesContainer');
  let horseIdCounter = 0;

  // ---------- Horse / Trainer / Jockey database (searchable dropdowns) ----------
  // Loaded from the local data/ database (see data/README.md). Each entry is
  // {name, file, races, wins, place2, place3, age?, sex?}. Fetched once,
  // asynchronously, over relative paths — only works when the page is served
  // over http(s) (e.g. GitHub Pages or a local dev server), not opened via
  // file://. If it fails to load, the name fields just behave as plain free
  // text inputs with no dropdown/autofill, so the app still works either way.
  let horsesData = [];
  let trainersData = [];
  let jockeysData = [];

  async function loadEntityIndex(role, setter){
    try{
      const res = await fetch(`data/${role}/_index.json`);
      if(!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      if(Array.isArray(data)) setter(data);
    } catch(err){
      console.warn(`Could not load ${role} database — dropdown search unavailable, manual entry still works.`, err);
    }
  }

  loadEntityIndex('horses', d => horsesData = d);
  loadEntityIndex('trainers', d => trainersData = d);
  loadEntityIndex('jockeys', d => jockeysData = d);

  function escapeHtml(str){
    return String(str).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  }

  function setFieldValue(card, key, value){
    const el = card.querySelector(`[data-field="${key}"]`);
    if(el && value !== undefined && value !== null) el.value = value;
  }

  function findEntityByName(data, name){
    if(!name) return null;
    const lower = name.trim().toLowerCase();
    return data.find(d => d.name.toLowerCase() === lower) || null;
  }

  // Generic search-as-you-type dropdown. `getData()` returns the current
  // entity array (lazy, so it still works once the async fetch above
  // resolves after this combobox was created). `onSelect(entity)` fires when
  // an item is chosen by click or Enter. `showMeta` (default true) toggles
  // the WR%/starts readout next to each result — off for the horse search,
  // where longer names were getting truncated to make room for it.
  function initCombobox(input, getData, onSelect, showMeta = true){
    const wrap = input.closest('.combo-wrap');
    if(!wrap) return;
    const list = document.createElement('ul');
    list.className = 'combo-list';
    wrap.appendChild(list);

    let matches = [];
    let activeIndex = -1;

    function render(){
      if(matches.length === 0){ close(); return; }
      list.innerHTML = matches.map((m, i) => `
        <li data-i="${i}">
          <span class="combo-name">${escapeHtml(m.name)}</span>
          ${showMeta ? `<span class="combo-meta">${m.races ? Math.round((m.wins / m.races) * 100) : 0}% WR &middot; ${m.races || 0} starts</span>` : ''}
        </li>
      `).join('');
      list.classList.add('open');
    }

    function highlight(){
      Array.from(list.children).forEach((li, i) => li.classList.toggle('active', i === activeIndex));
      const el = list.children[activeIndex];
      if(el) el.scrollIntoView({ block:'nearest' });
    }

    function close(){
      list.classList.remove('open');
      list.innerHTML = '';
      matches = [];
      activeIndex = -1;
    }

    function select(entity){
      input.value = entity.name;
      close();
      onSelect(entity);
    }

    input.addEventListener('input', () => {
      const q = input.value.trim().toLowerCase();
      if(!q){ close(); return; }
      matches = getData().filter(d => d.name.toLowerCase().includes(q)).slice(0, 8);
      activeIndex = -1;
      render();
    });

    input.addEventListener('keydown', (e) => {
      if(!list.classList.contains('open')) return;
      if(e.key === 'ArrowDown'){ e.preventDefault(); activeIndex = Math.min(activeIndex + 1, matches.length - 1); highlight(); }
      else if(e.key === 'ArrowUp'){ e.preventDefault(); activeIndex = Math.max(activeIndex - 1, 0); highlight(); }
      else if(e.key === 'Enter'){ if(activeIndex >= 0){ e.preventDefault(); select(matches[activeIndex]); } }
      else if(e.key === 'Escape'){ close(); }
    });

    // mousedown (not click) so it fires before the input's blur-triggered close
    list.addEventListener('mousedown', (e) => {
      const li = e.target.closest('li');
      if(!li) return;
      e.preventDefault();
      select(matches[parseInt(li.dataset.i, 10)]);
    });

    input.addEventListener('blur', () => setTimeout(close, 120));
  }

  function buildRacePanel(raceIndex){
    const panel = document.createElement('div');
    panel.className = 'panel race';
    panel.dataset.race = raceIndex;

    const isFirst = raceIndex === 0;
    const raceNumInput = isFirst
      ? `<input type="number" class="race-num-input" id="raceNum-${raceIndex}" data-leg="${raceIndex}" min="1" step="1" value="${raceIndex + 1}" title="Actual race number on the card">`
      : `<input type="number" class="race-num-input" id="raceNum-${raceIndex}" data-leg="${raceIndex}" value="${raceIndex + 1}" readonly tabindex="-1" title="Auto-set to one more than the previous race">`;

    panel.innerHTML = `
      <div class="race-head">
        <div class="race-head-left">
          ${raceNumInput}
          <div>
            <h2>Race</h2>
            <div class="race-sub">Leg ${raceIndex + 1} of ${RACE_COUNT}</div>
          </div>
        </div>
        <button type="button" class="add-horse-btn" data-add="${raceIndex}">+ Add Horse</button>
      </div>
      <div class="horse-list" id="horseList-${raceIndex}"></div>
    `;
    return panel;
  }

  function updateSubsequentRaceNumbers(){
    const firstEl = document.getElementById('raceNum-0');
    if(!firstEl) return;
    const base = parseInt(firstEl.value, 10);
    const baseValid = !isNaN(base);
    for(let r = 1; r < RACE_COUNT; r++){
      const el = document.getElementById('raceNum-' + r);
      if(el) el.value = baseValid ? (base + r) : '';
    }
  }

  function buildHorseCard(raceIndex, postNumber){
    const id = 'h' + (horseIdCounter++);
    const card = document.createElement('div');
    card.className = 'horse-card';
    card.dataset.horseId = id;

    let fieldsHTML = '';
    let currentGroup = null;
    let rowBuffer = [];

    function flushRow(){
      if(rowBuffer.length === 0) return;
      // JOCKEY/TRAINER groups get a searchable name dropdown in place of the
      // plain group label; HORSE has no group-level name field since the
      // horse name already lives in the card header above.
      const comboField = FIELDS.find(f => f.group === currentGroup && f.type === 'combobox');
      fieldsHTML += `
        ${currentGroup ? `
          <div class="group-header">
            ${comboField ? `
              <div class="combo-wrap group-combo-wrap">
                <input type="text" class="entity-name-input" data-field="${comboField.key}" placeholder="${comboField.placeholder}" autocomplete="off">
              </div>
            ` : `<span class="field-group-label">${currentGroup}</span>`}
            <span class="wr-pill" data-wr-group="${currentGroup}">– WR</span>
          </div>
        ` : ''}
        <div class="field-row" style="grid-template-columns:repeat(${rowBuffer.length}, 1fr)">
          ${rowBuffer.map(f => `
            <div>
              <label>${f.label}</label>
              <input type="number" min="0" step="1" data-field="${f.key}" placeholder="${f.placeholder}">
            </div>
          `).join('')}
        </div>
      `;
      rowBuffer = [];
    }

    // The JOCKEY/TRAINER combobox fields are rendered inside their group
    // header (above), so they're skipped in this generic numeric-field loop.
    // Each remaining group (HORSE/JOCKEY/TRAINER) renders as a single row
    // sized to its own field count.
    FIELDS.forEach(f => {
      if(f.type === 'combobox') return;
      if(f.group !== currentGroup){
        flushRow();
        currentGroup = f.group;
      }
      rowBuffer.push(f);
    });
    flushRow();

    card.innerHTML = `
      <div class="horse-card-top">
        <div class="post-badge" data-post="${postNumber}">${postNumber}</div>
        <div class="combo-wrap horse-combo-wrap">
          <input type="text" class="horse-name-input" data-field="name" placeholder="Horse name" autocomplete="off">
        </div>
        <label class="scratch-toggle" title="Scratched">
          <input type="checkbox" data-field="scratched">
          <span>Scr</span>
        </label>
        <button type="button" class="remove-horse" title="Remove horse">&times;</button>
      </div>
      ${fieldsHTML}
    `;

    // Horse/Jockey/Trainer name fields are searchable dropdowns backed by
    // the local data/ database. Selecting a horse auto-fills its own races/
    // wins/place stats plus its most recent trainer (name + that trainer's
    // stats) — the WR pills read these fields live. Jockey stays a separate,
    // independently-selected field.
    initCombobox(card.querySelector('[data-field="name"]'), () => horsesData, (h) => {
      setFieldValue(card, 'hRaces', h.races);
      setFieldValue(card, 'hWins', h.wins);
      setFieldValue(card, 'hPlace2', h.place2);
      setFieldValue(card, 'hPlace3', h.place3);
      if(h.trainer){
        setFieldValue(card, 'tName', h.trainer);
        const trainerEntry = findEntityByName(trainersData, h.trainer);
        if(trainerEntry){
          setFieldValue(card, 'tRaces', trainerEntry.races);
          setFieldValue(card, 'tWins', trainerEntry.wins);
          setFieldValue(card, 'tPlace2', trainerEntry.place2);
          setFieldValue(card, 'tPlace3', trainerEntry.place3);
        }
      }
      updateAllWinRates(card);
    }, false);
    const jockeyNameInput = card.querySelector('[data-field="jName"]');
    if(jockeyNameInput){
      initCombobox(jockeyNameInput, () => jockeysData, (j) => {
        setFieldValue(card, 'jRaces', j.races);
        setFieldValue(card, 'jWins', j.wins);
        setFieldValue(card, 'jPlace2', j.place2);
        setFieldValue(card, 'jPlace3', j.place3);
        updateAllWinRates(card);
      });
    }
    const trainerNameInput = card.querySelector('[data-field="tName"]');
    if(trainerNameInput){
      initCombobox(trainerNameInput, () => trainersData, (t) => {
        setFieldValue(card, 'tRaces', t.races);
        setFieldValue(card, 'tWins', t.wins);
        setFieldValue(card, 'tPlace2', t.place2);
        setFieldValue(card, 'tPlace3', t.place3);
        updateAllWinRates(card);
      });
    }

    const scratchCheckbox = card.querySelector('[data-field="scratched"]');
    scratchCheckbox.addEventListener('change', () => {
      setScratched(card, scratchCheckbox.checked);
    });

    Object.keys(GROUP_RATE_FIELDS).forEach(group => {
      const cfg = GROUP_RATE_FIELDS[group];
      const recalc = () => updateWinRate(card, group);
      const racesInput = card.querySelector(`[data-field="${cfg.races}"]`);
      const winsInput = card.querySelector(`[data-field="${cfg.wins}"]`);
      if(racesInput) racesInput.addEventListener('input', recalc);
      if(winsInput) winsInput.addEventListener('input', recalc);
    });
    updateAllWinRates(card);

    card.querySelector('.remove-horse').addEventListener('click', () => {
      const list = card.parentElement;
      if(list.children.length <= MIN_HORSES) return; // never drop below the minimum field size
      card.remove();
      renumberCards(list);
      updateHorseListControls(raceIndex);
    });

    return card;
  }

  // Sets both the checkbox state and the card's grayed-out appearance.
  // Scratched horses keep every stat they had entered — they're just
  // visually dimmed and excluded from the calculation (see readRace).
  function setScratched(card, checked){
    const cb = card.querySelector('[data-field="scratched"]');
    if(cb) cb.checked = checked;
    card.classList.toggle('is-scratched', checked);
  }

  // Red (0%) -> yellow (50%) -> green (100%), via a plain hue sweep.
  function wrColor(pct){
    const clamped = Math.max(0, Math.min(100, pct));
    const hue = clamped * 1.2; // 0=red, 60=yellow, 120=green
    return `hsl(${hue}, 72%, 38%)`;
  }

  function updateWinRate(card, group){
    const cfg = GROUP_RATE_FIELDS[group];
    if(!cfg) return;
    const pill = card.querySelector(`.wr-pill[data-wr-group="${group}"]`);
    if(!pill) return;
    const racesInput = card.querySelector(`[data-field="${cfg.races}"]`);
    const winsInput = card.querySelector(`[data-field="${cfg.wins}"]`);
    const races = num(racesInput ? racesInput.value : 0);
    const wins = num(winsInput ? winsInput.value : 0);
    if(races <= 0){
      pill.textContent = '– WR';
      pill.style.color = '#a39b84';
      return;
    }
    const pct = (wins / races) * 100;
    pill.textContent = Math.round(Math.max(0, Math.min(100, pct))) + '% WR';
    pill.style.color = wrColor(pct);
  }

  function updateAllWinRates(card){
    Object.keys(GROUP_RATE_FIELDS).forEach(group => updateWinRate(card, group));
  }

  function renumberCards(listEl){
    Array.from(listEl.children).forEach((card, i) => {
      const badge = card.querySelector('.post-badge');
      badge.textContent = i + 1;
      badge.dataset.post = i + 1;
    });
  }

  // Enable/disable the Add Horse button and each card's remove button so the
  // field can never shrink below MIN_HORSES or grow past MAX_HORSES.
  function updateHorseListControls(raceIndex){
    const list = document.getElementById('horseList-' + raceIndex);
    if(!list) return;
    const count = list.children.length;
    const addBtn = document.querySelector(`.add-horse-btn[data-add="${raceIndex}"]`);
    if(addBtn) addBtn.disabled = count >= MAX_HORSES;
    Array.from(list.children).forEach(card => {
      const removeBtn = card.querySelector('.remove-horse');
      if(removeBtn) removeBtn.disabled = count <= MIN_HORSES;
    });
  }

  function addHorse(raceIndex){
    const list = document.getElementById('horseList-' + raceIndex);
    if(list.children.length >= MAX_HORSES) return;
    const postNumber = list.children.length + 1;
    list.appendChild(buildHorseCard(raceIndex, postNumber));
    updateHorseListControls(raceIndex);
  }

  // Build the 5 race panels
  for(let r = 0; r < RACE_COUNT; r++){
    container.appendChild(buildRacePanel(r));
    for(let i = 0; i < STARTING_HORSES; i++){
      addHorse(r);
    }
  }

  document.getElementById('raceNum-0').addEventListener('input', updateSubsequentRaceNumbers);
  updateSubsequentRaceNumbers();

  container.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-add]');
    if(btn){
      addHorse(parseInt(btn.dataset.add, 10));
    }
  });

  // ---------- Shareable link ----------
  // State lives entirely in the URL hash, so the page works the same way
  // whether it's opened locally or hosted on GitHub Pages (no server/DB needed).
  // NOTE: each edit changes the state, so a new link must be copied after
  // every change if you want another device to see it.

  function serializeRaceCards(raceIndex){
    const list = document.getElementById('horseList-' + raceIndex);
    if(!list) return [];
    return Array.from(list.children).map(card => {
      const entry = { name: card.querySelector('[data-field="name"]').value };
      FIELDS.forEach(f => {
        const input = card.querySelector(`[data-field="${f.key}"]`);
        entry[f.key] = input ? input.value : '';
      });
      const scratchCheckbox = card.querySelector('[data-field="scratched"]');
      entry.scratched = scratchCheckbox ? scratchCheckbox.checked : false;
      return entry;
    });
  }

  function collectState(){
    const weights = {};
    WEIGHT_FIELD_IDS.forEach(id => {
      const el = document.getElementById(id);
      if(el) weights[id] = el.value;
    });
    return {
      v: 1,
      weights,
      sharpness: document.getElementById('sharpness').value,
      raceNumBase: document.getElementById('raceNum-0').value,
      races: Array.from({ length: RACE_COUNT }, (_, r) => serializeRaceCards(r)),
    };
  }

  function applyState(state){
    if(state.weights){
      Object.keys(state.weights).forEach(id => {
        const el = document.getElementById(id);
        if(el && state.weights[id] !== undefined) el.value = state.weights[id];
      });
    }
    if(state.sharpness !== undefined){
      const el = document.getElementById('sharpness');
      if(el) el.value = state.sharpness;
    }
    if(state.raceNumBase !== undefined){
      const el = document.getElementById('raceNum-0');
      if(el) el.value = state.raceNumBase;
    }
    updateSubsequentRaceNumbers();
    updateWeightSum();

    if(Array.isArray(state.races)){
      state.races.forEach((raceHorses, r) => {
        const list = document.getElementById('horseList-' + r);
        if(!list) return;
        list.innerHTML = '';
        raceHorses.forEach((h, i) => {
          const card = buildHorseCard(r, i + 1);
          Object.keys(h).forEach(key => {
            if(key === 'scratched') return; // applied separately below
            const input = card.querySelector(`[data-field="${key}"]`);
            if(input) input.value = h[key];
          });
          setScratched(card, !!h.scratched);
          updateAllWinRates(card);
          list.appendChild(card);
        });
        if(raceHorses.length === 0){
          for(let i = 0; i < STARTING_HORSES; i++){ addHorse(r); }
        }
        updateHorseListControls(r);
      });
    }
  }

  function encodeState(state){
    const json = JSON.stringify(state);
    const bytes = new TextEncoder().encode(json);
    let binary = '';
    bytes.forEach(b => { binary += String.fromCharCode(b); });
    return btoa(binary);
  }

  function decodeState(b64){
    const binary = atob(b64);
    const bytes = new Uint8Array(binary.length);
    for(let i = 0; i < binary.length; i++){ bytes[i] = binary.charCodeAt(i); }
    const json = new TextDecoder().decode(bytes);
    return JSON.parse(json);
  }

  function buildShareLink(){
    const encoded = encodeState(collectState());
    return window.location.origin + window.location.pathname + '#s=' + encoded;
  }

  function loadStateFromURL(){
    const hash = window.location.hash;
    if(!hash || hash.length < 2) return false;
    const match = hash.match(/[#&]s=([^&]+)/);
    if(!match) return false;
    try{
      const state = decodeState(match[1]);
      applyState(state);
      return true;
    } catch(err){
      console.warn('Could not load data from shared link:', err);
      return false;
    }
  }

  const shareLinkBtn = document.getElementById('shareLinkBtn');
  const shareStatus = document.getElementById('shareStatus');

  function showShareStatus(msg){
    if(!shareStatus) return;
    shareStatus.textContent = msg;
    setTimeout(() => { if(shareStatus.textContent === msg) shareStatus.textContent = ''; }, 3000);
  }

  if(shareLinkBtn){
    shareLinkBtn.addEventListener('click', async () => {
      const link = buildShareLink();
      window.location.hash = link.substring(link.indexOf('#') + 1);
      try{
        await navigator.clipboard.writeText(link);
        showShareStatus('Link copied — open it on any device to load this data.');
      } catch(err){
        showShareStatus('Could not auto-copy — link is in your address bar, copy it manually.');
      }
    });
  }

  // ---------- Scoring model ----------

  function num(v){
    const n = parseFloat(v);
    return isNaN(n) ? 0 : n;
  }

  function getRaceLabel(raceIndex){
    const el = document.getElementById('raceNum-' + raceIndex);
    const v = el ? el.value.trim() : '';
    return v === '' ? String(raceIndex + 1) : v;
  }

  function shrink(events, total, prior, k){
    return (events + k * prior) / (total + k);
  }

  function getWeights(){
    return {
      hw:  num(document.getElementById('w_hw').value),
      hp:  num(document.getElementById('w_hp').value),
      jw:  num(document.getElementById('w_jw').value),
      jp:  num(document.getElementById('w_jp').value),
      tw:  num(document.getElementById('w_tw').value),
      tp:  num(document.getElementById('w_tp').value),
    };
  }

  // ---------- Weight sum readout (excludes sharpness exponent) ----------

  const WEIGHT_FIELD_IDS = ['w_hw', 'w_hp', 'w_jw', 'w_jp', 'w_tw', 'w_tp'];
  const weightSumValueEl = document.getElementById('weightSumValue');

  function updateWeightSum(){
    if(!weightSumValueEl) return;
    const sum = WEIGHT_FIELD_IDS.reduce((total, id) => {
      const el = document.getElementById(id);
      return total + (el ? num(el.value) : 0);
    }, 0);
    weightSumValueEl.textContent = sum.toFixed(3);
  }

  WEIGHT_FIELD_IDS.forEach(id => {
    const el = document.getElementById(id);
    if(el) el.addEventListener('input', updateWeightSum);
  });

  updateWeightSum();

  function scoreHorse(h, W, wSum){
    const hw = shrink(h.hWins, h.hRaces, 0.125, 6);
    const hp = shrink(h.hPlace2 + h.hPlace3, h.hRaces, 0.25, 6);
    const jw = shrink(h.jWins, h.jRaces, 0.125, 8);
    const jp = shrink(h.jPlace2 + h.jPlace3, h.jRaces, 0.25, 8);
    const tw = shrink(h.tWins, h.tRaces, 0.125, 8);
    const tp = shrink(h.tPlace2 + h.tPlace3, h.tRaces, 0.25, 8);

    const raw = (W.hw*hw + W.hp*hp + W.jw*jw + W.jp*jp + W.tw*tw + W.tp*tp) / (wSum || 1);
    return Math.max(raw, 0.0001);
  }

  function readRace(raceIndex){
    const list = document.getElementById('horseList-' + raceIndex);
    const horses = [];
    Array.from(list.children).forEach(card => {
      const scratchCheckbox = card.querySelector('[data-field="scratched"]');
      if(scratchCheckbox && scratchCheckbox.checked) return; // scratched: keep stats, exclude from calc

      const get = (key) => card.querySelector(`[data-field="${key}"]`);
      const name = (get('name').value || '').trim();
      const entry = {
        name: name || 'Unnamed',
        hRaces: num(get('hRaces').value),
        hWins: num(get('hWins').value),
        hPlace2: num(get('hPlace2').value),
        hPlace3: num(get('hPlace3').value),
        jRaces: num(get('jRaces').value),
        jWins: num(get('jWins').value),
        jPlace2: num(get('jPlace2').value),
        jPlace3: num(get('jPlace3').value),
        tRaces: num(get('tRaces').value),
        tWins: num(get('tWins').value),
        tPlace2: num(get('tPlace2').value),
        tPlace3: num(get('tPlace3').value),
      };
      // Skip fully-blank cards (never touched)
      const hasAnyData = entry.hRaces || entry.jRaces || entry.tRaces;
      if(hasAnyData || name){
        horses.push(entry);
      }
    });
    return horses;
  }

  function computeRaceProbabilities(horses, W, sharpness){
    const wSum = W.hw + W.hp + W.jw + W.jp + W.tw + W.tp;
    const scored = horses.map(h => ({ name: h.name, score: scoreHorse(h, W, wSum) }));
    const sharpened = scored.map(s => ({ name: s.name, score: Math.pow(s.score, sharpness) }));
    const total = sharpened.reduce((sum, s) => sum + s.score, 0) || 1;
    return sharpened
      .map(s => ({ name: s.name, prob: s.score / total }))
      .sort((a, b) => b.prob - a.prob);
  }

  function buildCombinations(raceProbLists){
    // Carry forward only the top N per race to keep the search space small
    const trimmed = raceProbLists.map(list => list.slice(0, TOP_N_PER_RACE));

    let combos = [[]];
    trimmed.forEach(raceList => {
      const next = [];
      combos.forEach(prefix => {
        raceList.forEach(entry => {
          next.push([...prefix, entry]);
        });
      });
      combos = next;
    });

    return combos
      .map(combo => ({
        legs: combo,
        prob: combo.reduce((p, leg) => p * leg.prob, 1),
      }))
      .sort((a, b) => b.prob - a.prob)
      .slice(0, RESULT_COUNT);
  }

  // ---------- Form submit ----------

  const form = document.getElementById('pickForm');
  const errorBox = document.getElementById('errorBox');
  const resultsBox = document.getElementById('results');
  const comboList = document.getElementById('comboList');

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    errorBox.innerHTML = '';
    resultsBox.style.display = 'none';

    const W = getWeights();
    const sharpness = num(document.getElementById('sharpness').value) || 1;

    const raceProbLists = [];
    for(let r = 0; r < RACE_COUNT; r++){
      const horses = readRace(r);
      if(horses.length === 0){
        errorBox.innerHTML = `<div class="error-msg">Race ${getRaceLabel(r)} needs at least one horse with data entered.</div>`;
        return;
      }
      raceProbLists.push(computeRaceProbabilities(horses, W, sharpness));
    }

    const top10 = buildCombinations(raceProbLists);

    comboList.innerHTML = top10.map((combo, i) => `
      <div class="combo-row">
        <div class="combo-rank">${i + 1}</div>
        <div class="combo-legs">
          ${combo.legs.map((leg, r) => `<span class="leg"><span class="leg-r">R${getRaceLabel(r)}</span>${leg.name}</span>`).join('')}
        </div>
        <div class="combo-prob">${(combo.prob * 100).toFixed(3)}%</div>
      </div>
    `).join('');

    resultsBox.style.display = 'block';
    resultsBox.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  // Click a sequence row to dim it (mark eliminated) while watching races live.
  comboList.addEventListener('click', (e) => {
    const row = e.target.closest('.combo-row');
    if(row) row.classList.toggle('dimmed');
  });

  // If this page was opened via a shareable link (#s=...), load that data now.
  // Runs last so every field/listener it touches already exists.
  loadStateFromURL();

})();
