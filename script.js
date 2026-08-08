(function(){

  const RACE_COUNT = 5;
  const STARTING_HORSES = 6;
  const TOP_N_PER_RACE = 4; // horses carried forward per race when building combinations
  const RESULT_COUNT = 20;

  const FIELDS = [
    { key:'age',     label:'Age',              group:null,        placeholder:'yrs' },
    { key:'hRaces',  label:'Races',  group:'HORSE',   placeholder:'#' },
    { key:'hWins',   label:'Wins',   group:'HORSE',   placeholder:'#' },
    { key:'hPlace',  label:'2nd/3rd',group:'HORSE',   placeholder:'#' },
    { key:'jRaces',  label:'Races',  group:'JOCKEY',  placeholder:'#' },
    { key:'jWins',   label:'Wins',   group:'JOCKEY',  placeholder:'#' },
    { key:'jPlace',  label:'2nd/3rd',group:'JOCKEY',  placeholder:'#' },
    { key:'tRaces',  label:'Races',  group:'TRAINER', placeholder:'#' },
    { key:'tWins',   label:'Wins',   group:'TRAINER', placeholder:'#' },
    { key:'tPlace',  label:'2nd/3rd',group:'TRAINER', placeholder:'#' },
  ];

  const container = document.getElementById('racesContainer');
  let horseIdCounter = 0;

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
      fieldsHTML += `
        ${currentGroup ? `<span class="field-group-label">${currentGroup}</span>` : ''}
        <div class="field-row">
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

    FIELDS.forEach(f => {
      if(f.group !== currentGroup){
        flushRow();
        currentGroup = f.group;
      }
      rowBuffer.push(f);
      if(rowBuffer.length === 3){ flushRow(); }
    });
    flushRow();

    card.innerHTML = `
      <div class="horse-card-top">
        <div class="post-badge">${postNumber}</div>
        <input type="text" class="horse-name-input" data-field="name" placeholder="Horse name" value="Horse ${postNumber}">
        <button type="button" class="remove-horse" title="Remove horse">&times;</button>
      </div>
      ${fieldsHTML}
    `;

    card.querySelector('.remove-horse').addEventListener('click', () => {
      const list = card.parentElement;
      card.remove();
      renumberCards(list);
    });

    return card;
  }

  function renumberCards(listEl){
    Array.from(listEl.children).forEach((card, i) => {
      card.querySelector('.post-badge').textContent = i + 1;
    });
  }

  function addHorse(raceIndex){
    const list = document.getElementById('horseList-' + raceIndex);
    const postNumber = list.children.length + 1;
    list.appendChild(buildHorseCard(raceIndex, postNumber));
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
            const input = card.querySelector(`[data-field="${key}"]`);
            if(input) input.value = h[key];
          });
          list.appendChild(card);
        });
        if(raceHorses.length === 0){
          for(let i = 0; i < STARTING_HORSES; i++){ addHorse(r); }
        }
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

  function ageFactor(age){
    if(!age || age <= 0) return 0.5; // unknown age: neutral
    const dist = Math.abs(age - 5); // thoroughbred peak ~5yo
    return Math.max(0, 1 - dist * 0.12);
  }

  function getWeights(){
    return {
      hw:  num(document.getElementById('w_hw').value),
      hp:  num(document.getElementById('w_hp').value),
      jw:  num(document.getElementById('w_jw').value),
      jp:  num(document.getElementById('w_jp').value),
      tw:  num(document.getElementById('w_tw').value),
      tp:  num(document.getElementById('w_tp').value),
      age: num(document.getElementById('w_age').value),
    };
  }

  // ---------- Weight sum readout (excludes sharpness exponent) ----------

  const WEIGHT_FIELD_IDS = ['w_hw', 'w_hp', 'w_jw', 'w_jp', 'w_tw', 'w_tp', 'w_age'];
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
    const hp = shrink(h.hPlace, h.hRaces, 0.25, 6);
    const jw = shrink(h.jWins, h.jRaces, 0.125, 8);
    const jp = shrink(h.jPlace, h.jRaces, 0.25, 8);
    const tw = shrink(h.tWins, h.tRaces, 0.125, 8);
    const tp = shrink(h.tPlace, h.tRaces, 0.25, 8);
    const ag = ageFactor(h.age);

    const raw = (W.hw*hw + W.hp*hp + W.jw*jw + W.jp*jp + W.tw*tw + W.tp*tp + W.age*ag) / (wSum || 1);
    return Math.max(raw, 0.0001);
  }

  function readRace(raceIndex){
    const list = document.getElementById('horseList-' + raceIndex);
    const horses = [];
    Array.from(list.children).forEach(card => {
      const get = (key) => card.querySelector(`[data-field="${key}"]`);
      const name = (get('name').value || '').trim();
      const entry = {
        name: name || 'Unnamed',
        age: num(get('age').value),
        hRaces: num(get('hRaces').value),
        hWins: num(get('hWins').value),
        hPlace: num(get('hPlace').value),
        jRaces: num(get('jRaces').value),
        jWins: num(get('jWins').value),
        jPlace: num(get('jPlace').value),
        tRaces: num(get('tRaces').value),
        tWins: num(get('tWins').value),
        tPlace: num(get('tPlace').value),
      };
      // Skip fully-blank cards (never touched)
      const hasAnyData = entry.hRaces || entry.jRaces || entry.tRaces || entry.age;
      if(hasAnyData || name){
        horses.push(entry);
      }
    });
    return horses;
  }

  function computeRaceProbabilities(horses, W, sharpness){
    const wSum = W.hw + W.hp + W.jw + W.jp + W.tw + W.tp + W.age;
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
