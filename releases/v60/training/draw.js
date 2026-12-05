(() => {
  const drawButton = document.getElementById('draw');
  const sampleButton = document.getElementById('sample');
  const sceneTitle = document.getElementById('scene-title');
  const sceneBrief = document.getElementById('scene-brief');
  const handView = document.getElementById('hand');
  const status = document.getElementById('draw-status');

  if (typeof TRAINING_DECK === 'undefined') {
    sceneBrief.textContent = '请先完整解压续作包，再打开此页。';
    drawButton.disabled = true;
    sampleButton.disabled = true;
    return;
  }

  const dimensions = [
    ['event', '剧本事件'], ['space', '限定时空'], ['goal', '主角任务'],
    ['opponent', '对手关系'], ['practice', '表演练习'], ['emotion', '情绪练习'],
  ];
  const families = {
    A: '失物认领', B: '临时换位', C: '共同交付', D: '误会核实',
    E: '临别挽留', F: '失误补救', G: '机会分配',
  };
  const demoIds = ['E01', 'S01', 'G01', 'R01', 'P12', 'M10'];
  const illustrated = [
    { id: 'E01', slot: 0, family: 'A', focus: '认领人隔桌指出书包上的红拉链，暂管人还扶着包，等他给出凭据。' },
    { id: 'S04', slot: 1, family: 'B', focus: '矮凳旁的红绳划出候场边界。谁先迈过这条线，要看两人怎样说定出场次序。' },
    { id: 'G07', slot: 2, family: 'C', focus: '工作台上的小舞台垂着红幕。要把幕布系牢，两人得先说定谁扶架、谁动手。' },
    { id: 'R12', slot: 3, family: 'D', focus: '原件在对方手里。主角借桌上另一份铁丝册里的红书签，指出要核对的位置。' },
    { id: 'M21', slot: 5, family: 'E', focus: '长凳旁，一人拿着扎红线的包裹，另一人的手停在半途。再停一拍，还来得及挽留。' },
    { id: 'P12', slot: 4, family: 'F', focus: '同伴指向椅座接头。跪在椅旁的人循着手势找到短红线，调整检查的位置。' },
  ];
  const stageExample = {
    id: 'E19', slot: 0, family: 'G',
    focus: '报名板上最后一格用红线标出。两人看清只剩一个名额，才开始提出各自的理由。',
  };
  const pools = dimensions.map(([key]) => TRAINING_DECK[key]);
  const sampleHand = pools.map((pool, slot) => pool.find(card => card.id === demoIds[slot]));
  let hand = [...sampleHand];

  const escape = value => String(value).replace(/[&<>"]/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;',
  })[char]);
  const pick = pool => pool[Math.floor(Math.random() * pool.length)];

  function compatible(slot, family) {
    if (slot >= 4) return pools[slot];
    return pools[slot].filter(card => card.family === family);
  }

  function requirements(card) {
    return `<dl><dt>上台要求</dt><dd>${escape(card.require)}</dd><dt>复盘观察</dt><dd>${escape(card.review)}</dd></dl>`;
  }

  function artwork(card, lazy = false) {
    const path = `art/${escape(card.id)}.png`;
    const title = escape(card.title);
    return `<a class="art-link" href="${path}" target="_blank" rel="noopener" aria-label="看大图：${title}"><img src="${path}" alt="${title}的铁丝与毛线舞台图"${lazy ? ' loading="lazy"' : ''}></a>`;
  }

  function renderHand(message) {
    const [event, space] = hand;
    sceneTitle.textContent = `本轮场景 · ${families[event.family]}`;
    sceneBrief.textContent = `${space.text}${event.text}`;
    handView.innerHTML = hand.map((card, slot) => {
      const label = dimensions[slot][1];
      const art = illustrated.some(entry => entry.id === card.id && entry.family === event.family)
        ? artwork(card)
        : '';
      return `<article class="card" data-id="${escape(card.id)}">
        <div class="card-top"><span class="card-label">${label}</span><span class="card-id">${escape(card.id)}</span></div>
        ${art}
        <h3>${escape(card.title)}</h3>
        <p>${escape(card.text)}</p>
        ${requirements(card)}
        <button type="button" class="redraw" data-redraw="${slot}" aria-label="换一张${label}">换这一张</button>
      </article>`;
    }).join('');
    status.textContent = message;
  }

  const gallery = illustrated.map(entry => {
    const card = pools[entry.slot].find(candidate => candidate.id === entry.id);
    const label = dimensions[entry.slot][1];
    return `<article class="card" data-gallery-id="${entry.id}">
      <div class="card-top"><span class="card-label">${label} · ${families[entry.family]}</span><span class="card-id">${entry.id}</span></div>
      ${artwork(card, true)}
      <h3>${escape(card.title)}</h3>
      <p>${escape(card.text)}</p>
      <p class="focus">${entry.focus}</p>
    </article>`;
  });
  const sceneCard = pools[stageExample.slot].find(card => card.id === stageExample.id);
  gallery.push(`<article class="card stage-example" data-stage-example="${stageExample.id}">
    ${artwork(sceneCard, true)}
    <div class="card-top"><span class="card-label">情境样图 · ${families[stageExample.family]}</span></div>
    <div class="stage-copy">
      <h3>${escape(sceneCard.title)}</h3>
      <p>${escape(sceneCard.text)}</p>
      <p class="focus">${stageExample.focus}</p>
    </div>
  </article>`);
  document.getElementById('gallery-cards').innerHTML = gallery.join('');

  document.getElementById('directory').innerHTML = pools.map((pool, slot) => `
    <details><summary>${dimensions[slot][1]} · ${pool.length} 张</summary>
      <ol class="directory-list">${pool.map(card => {
        const group = families[card.family] || card.group;
        return `<li data-directory-id="${escape(card.id)}">
          <span class="card-id">${escape(card.id)}${group ? ` · ${escape(group)}` : ''}</span>
          <h3>${escape(card.title)}</h3><p>${escape(card.text)}</p>
          ${requirements(card)}
        </li>`;
      }).join('')}</ol>
    </details>`).join('');

  drawButton.addEventListener('click', () => {
    const event = pick(pools[0]);
    hand = dimensions.map((dimension, slot) => slot === 0 ? event : pick(compatible(slot, event.family)));
    renderHand('已抽出一组新的六维卡。');
  });

  sampleButton.addEventListener('click', () => {
    hand = [...sampleHand];
    renderHand('已恢复示例六卡。');
  });

  handView.addEventListener('click', action => {
    const button = action.target.closest('button[data-redraw]');
    if (!button) return;
    const slot = Number(button.dataset.redraw);
    const choices = compatible(slot, hand[0].family).filter(card => card.id !== hand[slot].id);
    hand[slot] = pick(choices);
    renderHand(`已换出${dimensions[slot][1]}，新卡为${hand[slot].title}。`);
    handView.querySelector(`[data-redraw="${slot}"]`).focus();
  });

  renderHand('已显示示例六卡。');
})();
