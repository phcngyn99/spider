const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const context = vm.createContext({});
for (const file of ['config.js', 'content/documents.js', 'content/wikipedia.js', 'engine/ik.js', 'engine/spider.js', 'engine/scene.js']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../Resources/web', file), 'utf8'), context, { filename: file });
}
const renderContext = vm.createContext({});
for (const file of ['config.js', 'content/documents.js', 'content/wikipedia.js', 'engine/ik.js', 'engine/spider.js', 'engine/scene.js', 'engine/renderer.js']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../Resources/web', file), 'utf8'), renderContext, { filename: file });
}
vm.runInContext(`
  const close = (a,b) => { if (Math.abs(a-b)>1e-6 || !Number.isFinite(a)) throw Error('invalid segment'); };
  for (const [x,y] of [[0,0],[30,20],[900,-300],[0,1]]) {
    const solved = Crawler.solve(0,0,x,y,24,32,1);
    close(Math.hypot(solved[0],solved[1]), 24);
    close(Math.hypot(solved[2]-solved[0],solved[3]-solved[1]), 32);
  }
  if (Crawler.wikipediaArticles.length !== 14 || Crawler.documents.length !== 27) throw Error('offline Wikipedia pack size');
  if (Crawler.settings().density !== 'high') throw Error('book density default');
  if (Crawler.settings().scroll !== 1) throw Error('scroll pace default');
  if (Crawler.settings({scroll: 1.6}).scroll !== 1.6 || Crawler.settings({scroll: 9}).scroll !== 1) throw Error('scroll pace validation');
  const extraction = new Crawler.Scene(17, {});
  extraction.resize(1440,900,8.4,14);
  const spawnA = new Crawler.Scene(201, {count:1});
  const spawnB = new Crawler.Scene(202, {count:1});
  const spawnARepeat = new Crawler.Scene(201, {count:1});
  for (const scene of [spawnA, spawnB, spawnARepeat]) scene.resize(1440,900,8.4,14);
  const [firstSpawn, secondSpawn, repeatSpawn] = [spawnA, spawnB, spawnARepeat].map(scene => scene.spiders[0]);
  if (firstSpawn.x === secondSpawn.x && firstSpawn.y === secondSpawn.y)
    throw Error('different screen seeds must produce different spider spawn points');
  if (firstSpawn.x !== repeatSpawn.x || firstSpawn.y !== repeatSpawn.y)
    throw Error('seeded spider spawn must remain deterministic');
  const displayA = new Crawler.Scene(201, {count:1}, {index:0,count:2});
  const displayB = new Crawler.Scene(201, {count:1}, {index:1,count:2});
  displayA.resize(1440,900,8.4,14);
  displayB.resize(1440,900,8.4,14);
  if (displayA.spiders[0].x === displayB.spiders[0].x && displayA.spiders[0].y === displayB.spiders[0].y)
    throw Error('the same seed must still place spiders differently on separate displays');
  if (![firstSpawn.x, firstSpawn.y, secondSpawn.x, secondSpawn.y].every(Number.isFinite))
    throw Error('random spider spawn must stay finite');
  const crawler = new Crawler.Scene(733, {count:1});
  crawler.resize(1512,982,8.4,14);
  crawler.continuousCrawl = true;
  const crawlTargets = [];
  for (let y = 100; y < 900; y += 36) for (let x = 190; x < 1400; x += 47) {
    crawlTargets.push({id: 500000 + crawlTargets.length, text:'crawl word',
      left:x, top:y, width:44, height:16});
  }
  crawler.setExternalTargets(crawlTargets);
  let west = Infinity, east = -Infinity;
  for (let frame = 0; frame < 1800; frame++) {
    crawler.advance(1 / 30);
    west = Math.min(west, crawler.spiders[0].x);
    east = Math.max(east, crawler.spiders[0].x);
  }
  if (east - west < 930 || crawler.tears < 10)
    throw Error('crawler should cross the article and extract regularly: span=' + (east-west) + ', tears=' + crawler.tears);
  console.log('Continuous crawl: ' + Math.round(east-west) + ' px lateral range, ' + crawler.tears + ' extracts in 60 simulated seconds');
  extraction.setExternalTargets([{id:900001,text:'article text',left:80,top:90,width:120,height:16}]);
  const attached = extraction.targets[0];
  extraction.setExternalTargets([{id:900001,text:'article text',left:80,top:94,width:120,height:16}]);
  if (extraction.targets[0] !== attached || attached.top !== 94 || !extraction.valid(attached))
    throw Error('article target identity and geometry must persist during scroll');
  extraction.threads.push({});
  extraction.fragments.push({});
  extraction.resetExternalPage();
  if (extraction.threads.length || extraction.fragments.length) throw Error('page changes clear old article effects');
  const life = new Crawler.Scene(31, {count:2, eggThreshold:2, eggCooldown:1.5, incubation:2});
  life.resize(1440,900,8.4,14);
  if (life.spiders.length !== 1) throw Error('one-spider startup');
  let sawEgg = false, sawHatch = false, maxSpiders = 1, maxEggs = 0, maxSpidersCap = 0;
  for (let i = 0; i < 18000; i++) {
    life.advance(1/30);
    maxSpiders = Math.max(maxSpiders, life.spiders.length);
    maxEggs = Math.max(maxEggs, life.eggs.length);
    if (life.eggs.length) sawEgg = true;
    if (life.spiders.length > 1) sawHatch = true;
  }
  if (!sawEgg) throw Error('egg never laid');
  if (!sawHatch) throw Error('egg never hatched');
  if (maxSpiders > 2 || maxEggs > 1) throw Error('lifecycle bounds');
  if (!life.spiders.every(spider => spider.growth === 1)) throw Error('offspring never reached full size');
  if (life.exploration.targets.size < 2) throw Error('exploration not measured');
  if (life.exploration.extractions < 1) throw Error('extractions not measured');
  const solo = new Crawler.Scene(31, {count:1, eggThreshold:1, eggCooldown:0.5, incubation:1});
  solo.resize(1440,900,8.4,14);
  const t0 = solo.targets[0];
  if (solo.layEgg(solo.spiders[0], t0) !== null) throw Error('population cap must block laying');
  const forced = new Crawler.Scene(31, {count:2, eggThreshold:1, eggCooldown:0.5, incubation:1});
  forced.resize(1440,900,8.4,14);
  const anchor = forced.targets[0];
  if (!forced.layEgg(forced.spiders[0], anchor)) throw Error('forced laying failed');
  if (forced.eggs[0].x !== anchor.x || forced.eggs[0].y !== anchor.y) throw Error('egg not anchored to target');
  forced.advance(1/30);
  forced.setExternalTargets([{id:999999,text:'replacement page',left:10,top:10,width:50,height:14}]);
  for (let i = 0; i < 30; i++) forced.advance(1/30);
  if (forced.eggs.length) throw Error('egg survived a page change');
  if (!forced.layEgg(forced.spiders[0], forced.targets[0])) throw Error('relaying after abort failed');
  forced.resetExternalPage();
  if (forced.eggs.length) throw Error('egg survived page reset');
  forced.advance(1/30);
  if (forced.spiders.length !== 1) throw Error('unexpected spider after cleanup');
  if (!forced.spiders.every(spider => spider.legs.length === 8)) throw Error('offspring leg count');
  for (const spider of forced.spiders) {
    if (!Number.isFinite(spider.x + spider.y + spider.angle)) throw Error('offspring geometry');
  }
  extraction.setExternalTargets([{id:900002,text:'colored span',left:80,top:90,width:120,height:16,color:'#ec87bf'}]);
  if (extraction.targets.find(t => t.id === 900002)?.color !== '#ec87bf') throw Error('external target color');
  extraction.setExternalTargets([{id:900003,text:'plain span',left:80,top:110,width:120,height:16}]);
  if (extraction.targets.find(t => t.id === 900003)?.color !== null) throw Error('plain target color stays null');
  const imageFX = new Crawler.Scene(83, {count:1});
  imageFX.resize(1440,900,8.4,14);
  imageFX.setExternalTargets([
    {id:910001,text:'',left:700,top:300,width:320,height:180,color:'#eac277'},
    {id:910002,text:'caption below the photo',left:700,top:490,width:220,height:16}]);
  const photo = imageFX.targets.find(t => t.id === 910001);
  const caption = imageFX.targets.find(t => t.id === 910002);
  if (!imageFX.isImage(photo) || imageFX.isImage(caption)) throw Error('image target detection');
  const fx = imageFX.spiders[0];
  fx.state = 'IDLE';
  fx.until = imageFX.time + 30;
  fx.target = null;
  for (const leg of fx.legs) { leg.progress = 1; leg.delay = 0; leg.target = null; }
  const front = fx.legs[0];
  front.target = photo;
  front.foot.x = photo.x + 40; front.foot.y = photo.y + 30;
  imageFX.noteGrip(fx, front);
  if (imageFX.grips.length !== 1 || imageFX.grips[0].ink !== '#eac277') throw Error('image grip recorded with sampled ink');
  if (imageFX.grips[0].dx !== 40 || imageFX.grips[0].dy !== 30) throw Error('grip offset relative to image');
  for (let i = 0; i < 5; i++) imageFX.noteGrip(fx, front);
  if (imageFX.grips.length > 3) throw Error('grip bound exceeded');
  if (imageFX.sampleImage(fx, caption)) throw Error('sampling must reject non-image targets');
  if (!imageFX.sampleImage(fx, photo)) throw Error('image sampling failed');
  const strand = imageFX.threads.find(t => t.sample);
  if (!strand || !strand.joint) throw Error('sample strand needs a joint');
  if (Math.abs(strand.adx) > photo.w/2 + 0.5 || Math.abs(strand.ady) > photo.h/2 + 0.5) throw Error('strand anchor off image bounds');
  if (Math.hypot(strand.adx + photo.x - fx.x, strand.ady + photo.y - fx.y) < 1) throw Error('strand anchor collapsed onto spider');
  if (imageFX.threads.filter(t => t.sample).length !== 1) throw Error('sample strand count');
  if (imageFX.sampleImage(fx, photo)) throw Error('sampling cooldown not enforced');
  imageFX.setExternalTargets([{id:910004,text:'',left:120,top:320,width:100,height:80}]);
  imageFX.nextSampleTime = 0;
  const neutral = imageFX.targets.find(t => t.id === 910004);
  if (!imageFX.isImage(neutral)) throw Error('neutral image target');
  if (!imageFX.sampleImage(fx, neutral)) throw Error('neutral image sampling failed');
  const neutralStrand = imageFX.threads.filter(t => t.sample).pop();
  if (neutralStrand.ink !== '#7fc4c9') throw Error('neutral fallback accent');
  imageFX.tear(fx, photo);
  if (imageFX.tears || imageFX.fragments.length) throw Error('image target must not be torn');
  for (let i = 0; i < 90; i++) imageFX.advance(1/30);
  if (imageFX.grips.length) throw Error('grip did not fade');
  if (imageFX.threads.some(t => t.sample)) throw Error('sample strand did not expire');
  imageFX.setExternalTargets([{id:910002,text:'caption below the photo',left:700,top:490,width:220,height:16}]);
  imageFX.advance(1/30);
  if (imageFX.grips.length) throw Error('grip survived missing image target');
  fx.target = photo;
  imageFX.advance(1/30);
  if (fx.state !== 'RECOVER' || fx.target !== null) throw Error('stale image target not recovered');
  imageFX.setExternalTargets([{id:910003,text:'',left:120,top:120,width:100,height:80,color:'#7de1eb'}]);
  const recovered = imageFX.targets.find(t => t.id === 910003);
  if (!imageFX.isImage(recovered)) throw Error('recovered image target');
  imageFX.resetExternalPage();
  if (imageFX.grips.length || imageFX.threads.length) throw Error('image effects survived page reset');
  const motion = new Crawler.Scene(97, {count:2});
  motion.resize(1440,900,8.4,14);
  motion.setExternalTargets([
    {id:920001,text:'cradle of civilization concentrated along the lower reaches',left:300,top:200,width:420,height:18},
    {id:920002,text:'second paragraph for the second spider',left:300,top:600,width:380,height:18}]);
  const wordTarget = motion.targets.find(t => t.id === 920001);
  const lead = motion.spiders[0];
  const second = new Crawler.Spider(1, motion);
  motion.spiders.push(second);
  if (!motion.setWordSelection({targetId: 920001, text: 'civilization', dx: 42, dy: 2, w: 78, h: 15}))
    throw Error('word selection rejected');
  if (!motion.wordFor(wordTarget) || motion.wordFor(wordTarget).text !== 'civilization') throw Error('word selection lookup');
  if (motion.setWordSelection({targetId: 999999, text: 'ghost', dx: 0, dy: 0, w: 10, h: 10})) throw Error('stale word accepted');
  lead.state = 'ATTACH';
  lead.target = wordTarget;
  lead.anchorLeg = null;
  lead.angle = 0;
  lead.until = motion.time + 10;
  lead.x = wordTarget.x - 60; lead.y = wordTarget.y;
  for (const leg of lead.legs) { leg.progress = 1; leg.delay = 0; leg.target = null; }
  for (let i = 0; i < 45; i++) motion.advance(1/30);
  if (!lead.anchorLeg) throw Error('no anchor chosen for text target');
  if (lead.anchorLeg.socket > 1) throw Error('anchor must use a front foot, socket ' + lead.anchorLeg.socket);
  for (let i = 0; i < 10; i++) motion.advance(1/30);
  if (!motion.scrollHoldActive()) throw Error('extraction must request a scroll hold');
  const holdEnd = motion.scrollHoldUntil;
  second.state = 'ATTACH';
  second.target = motion.targets.find(t => t.id === 920002);
  if (motion.requestScrollHold(second, 0.8)) throw Error('second spider must not extend the hold');
  motion.advance(1/30);
  if (motion.scrollHoldUntil > holdEnd + 0.31) throw Error('hold extended too far while active');
  for (let i = 0; i < 90; i++) motion.advance(1/30);
  if (motion.scrollHoldActive()) throw Error('hold must expire');
  if (motion.requestScrollHold(lead, 0.5)) throw Error('hold cooldown not enforced');
  motion.tear(lead, wordTarget);
  const frag = motion.fragments[motion.fragments.length - 1];
  if (!frag || frag.text !== 'civilization') throw Error('fragment must be the exact selected word');
  if (frag.dx !== 42 || frag.dy !== 2 || frag.ww !== 78) throw Error('fragment must carry the word rect');
  if (frag.life > 1.4) throw Error('fragment fade must stay near one second');
  if (frag.zoom > 1.25) throw Error('fragment scale must stay near 1');
  motion.setExternalTargets([{id:920003,text:'replacement page words',left:300,top:200,width:300,height:18}]);
  if (motion.word) throw Error('word selection survived page change');
  if (motion.scrollHoldActive()) throw Error('scroll hold survived page change');
  const fallbackScene = new Crawler.Scene(99, {count:1});
  fallbackScene.resize(1440,900,8.4,14);
  fallbackScene.setExternalTargets([{id:930001,text:'alpha beta gamma delta',left:300,top:200,width:300,height:18}]);
  const fallbackTarget = fallbackScene.targets[0];
  fallbackScene.tear(fallbackScene.spiders[0], fallbackTarget);
  const fallbackFrag = fallbackScene.fragments[0];
  if (!fallbackFrag || !fallbackTarget.text.includes(fallbackFrag.text)) throw Error('fallback word without selection');
  if (fallbackFrag.dx < 0 || fallbackFrag.dx > fallbackTarget.w) throw Error('fallback word offset outside target');
  const words = new Crawler.Scene(101, {count:1});
  words.resize(1440,900,8.4,14);
  words.setExternalTargets([
    {id:940001,text:'The atom and the ARTIFICIAL atom, plus gravity.',left:300,top:200,width:420,height:18},
    {id:940002,text:'plain text without keywords',left:300,top:400,width:300,height:18}]);
  const atomTarget = words.targets.find(t => t.id === 940001);
  const plainTarget = words.targets.find(t => t.id === 940002);
  const ws = words.spiders[0];
  ws.state = 'IDLE'; ws.until = words.time + 20; ws.target = null;
  for (const leg of ws.legs) { leg.progress = 1; leg.delay = 0; leg.target = null; }
  const probe = ws.legs[1];
  probe.target = atomTarget;
  probe.foot.x = atomTarget.x + 30; probe.foot.y = atomTarget.y;
  const hit = words.noteWordReaction(ws, probe);
  if (!hit || hit.token !== 'atom' || hit.ink !== '#7de1eb' || hit.style !== 'arcs') throw Error('special word reaction');
  if (hit.w !== atomTarget.w) throw Error('unrefined reaction uses target rect');
  const plain = ws.legs[2];
  plain.target = plainTarget;
  plain.foot.x = plainTarget.x; plain.foot.y = plainTarget.y;
  if (words.noteWordReaction(ws, plain)) throw Error('plain word must not react');
  const outside = ws.legs[3];
  outside.target = atomTarget;
  outside.foot.x = atomTarget.x + atomTarget.w / 2 + 8; outside.foot.y = atomTarget.y;
  if (words.noteWordReaction(ws, outside)) throw Error('contact-only triggering failed');
  const sameKey = ws.legs[4];
  sameKey.target = atomTarget;
  sameKey.foot.x = atomTarget.x - 20; sameKey.foot.y = atomTarget.y;
  words.nextWordReactionTime = 0;
  if (words.noteWordReaction(ws, sameKey)) throw Error('same word instance cooldown failed');
  if (!words.refineReaction(hit.id, {dx: 24, dy: 1, w: 34, h: 15})) throw Error('reaction refinement');
  if (hit.w !== 34) throw Error('refined rect not applied');
  if (words.refineReaction(999, {dx: 0, dy: 0, w: 5, h: 5})) throw Error('unknown reaction refined');
  words.nextWordReactionTime = 0;
  words.setExternalTargets([{id:940003,text:'quantum network learning',left:300,top:500,width:300,height:18}]);
  words.reactions.length = 1;
  const qTarget = words.targets.find(t => t.id === 940003);
  const qLeg = ws.legs[5];
  qLeg.target = qTarget; qLeg.foot.x = qTarget.x; qLeg.foot.y = qTarget.y;
  const qReaction = words.noteWordReaction(ws, qLeg);
  if (!qReaction || qReaction.token !== 'quantum') throw Error('distinct word reaction after spacing reset');
  words.nextWordReactionTime = 0;
  words.setExternalTargets([{id:940004,text:'robot engine bridge',left:300,top:600,width:300,height:18}]);
  words.reactions.length = 2;
  const rTarget = words.targets.find(t => t.id === 940004);
  const rLeg = ws.legs[6];
  rLeg.target = rTarget; rLeg.foot.x = rTarget.x; rLeg.foot.y = rTarget.y;
  if (!words.noteWordReaction(ws, rLeg)) throw Error('third reaction missing');
  words.nextWordReactionTime = 0;
  words.setExternalTargets([{id:940005,text:'turbine mechanism circuit',left:300,top:700,width:300,height:18}]);
  const tTarget = words.targets.find(t => t.id === 940005);
  const tLeg = ws.legs[7];
  tLeg.target = tTarget; tLeg.foot.x = tTarget.x; tLeg.foot.y = tTarget.y;
  if (words.noteWordReaction(ws, tLeg)) throw Error('reaction cap exceeded');
  for (let i = 0; i < 120; i++) words.advance(1/30);
  if (words.reactions.length) throw Error('reactions did not fade');
  words.resetExternalPage();
  if (words.wordCooldowns.size) throw Error('cooldown references survived page reset');
  if (words.specialWordFor('ARTIFICIAL anatomy')) throw Error('substring must not match');
  if (!words.specialWordFor('The COLOUR wheel.')) throw Error('case and punctuation normalized');
  const meta = new Crawler.Scene(113, {count:2});
  meta.resize(1440,900,8.4,14);
  meta.setExternalTargets([
    {id:950001,text:'light carries energy through space',left:300,top:200,width:420,height:18},
    {id:950002,text:'the planet feels gravity and mass',left:300,top:400,width:420,height:18},
    {id:950003,text:'artificial systems process massive colour',left:300,top:600,width:420,height:18}]);
  if (!meta.metabolicEntryFor('energy') || meta.metabolicEntryFor('artificial') ||
      meta.metabolicEntryFor('massive')) throw Error('metabolic matching must be whole-word');
  if (meta.metabolicEntryFor('COLOURS,').kind !== 'pigmented' ||
      meta.metabolicEntryFor('GRAVITY.').kind !== 'weighted') throw Error('metabolic normalization');
  const m1 = meta.spiders[0];
  const energyTarget = meta.targets.find(t => t.id === 950001);
  m1.state = 'IDLE'; m1.until = meta.time + 20; m1.target = null;
  for (const leg of m1.legs) { leg.progress = 1; leg.delay = 0; leg.target = null; }
  const touchLeg = m1.legs[0];
  touchLeg.target = energyTarget; touchLeg.foot.x = energyTarget.x; touchLeg.foot.y = energyTarget.y;
  meta.nextWordReactionTime = 0;
  if (!meta.noteWordReaction(m1, touchLeg)) throw Error('metabolic word still supports touch reaction');
  if (m1.metabolism) throw Error('touch alone must not grant a state');
  meta.setWordSelection({targetId:950001, text:'energy', dx:104, dy:2, w:40, h:14});
  m1.anchorLeg = touchLeg;
  meta.tear(m1, energyTarget);
  const fragE = meta.fragments[meta.fragments.length - 1];
  if (!fragE || fragE.text !== 'energy') throw Error('exact word extracted before state');
  if (!m1.metabolism || m1.metabolism.kind !== 'energized') throw Error('energized state on extraction');
  if (!m1.intake || !m1.intake.leg || m1.intake.leg !== m1.anchorLeg ||
      Math.abs(m1.intake.until - (meta.time + 0.7)) > 0.01 || m1.intake.ink !== '#7de1eb')
    throw Error('intake must travel the contacting leg');
  meta.advance(1/30);
  if (!(m1.currentSpeed > 1 && m1.currentSpeed < 1.25)) throw Error('entry ramp must be gradual');
  for (let i = 0; i < 40; i++) meta.advance(1/30);
  if (Math.abs(m1.currentSpeed - 1.25) > 0.001) throw Error('energized multiplier 1.25');
  if (m1.metabolize(meta.metabolicEntryFor('gravity'), meta.time, 1, null))
    throw Error('extraction identity must grant once');
  m1.intake = null;
  meta.setWordSelection({targetId:950002, text:'gravity', dx:64, dy:2, w:46, h:14});
  meta.tear(m1, meta.targets.find(t => t.id === 950002));
  if (!m1.metabolism || m1.metabolism.kind !== 'weighted') throw Error('state replacement');
  if (Math.abs(m1.metabolism.originSpeed - 1.25) > 0.02) throw Error('replacement starts from current multiplier');
  const wExpiry = m1.metabolism.expiry;
  if (m1.metabolize(meta.metabolicEntryFor('mass'), meta.time, meta.tears, null) ||
      m1.metabolism.expiry !== wExpiry) throw Error('same state must not refresh');
  meta.time += 10;
  for (let i = 0; i < 45; i++) m1.metabolicStep(meta, 1/30);
  if (m1.metabolism) throw Error('state must expire');
  if (Math.abs(m1.currentSpeed - 1) > 0.02) throw Error('speed restored after expiry');
  if (m1.refractoryUntil <= meta.time) throw Error('refractory window after expiry');
  meta.setWordSelection({targetId:950003, text:'colour', dx:190, dy:2, w:44, h:14});
  if (m1.metabolize(meta.metabolicEntryFor('colour'), meta.time, ++meta.tears, null))
    throw Error('refractory must block re-grant');
  meta.time += 3.2;
  meta.tear(m1, meta.targets.find(t => t.id === 950003));
  if (!m1.metabolism || m1.metabolism.kind !== 'pigmented') throw Error('state after refractory');
  if (meta.spiders[1] && (meta.spiders[1].metabolism || meta.spiders[1].currentSpeed !== 1))
    throw Error('second spider must stay neutral');
  const child = new Crawler.Spider(2, meta);
  if (child.metabolism || child.currentSpeed !== 1) throw Error('offspring start neutral');
  meta.resetExternalPage();
  if (!m1.metabolism || !m1.metabolism.fastFade) throw Error('page change must begin fast fade');
  meta.time += 0.7;
  for (let i = 0; i < 45; i++) m1.metabolicStep(meta, 1/30);
  if (m1.metabolism) throw Error('fast fade must clear state');
  if (Math.abs(m1.currentSpeed - 1) > 0.02) throw Error('fast fade restores neutral speed');
  const scrollScene = new Crawler.Scene(117, {count:1});
  scrollScene.resize(1440,900,8.4,14);
  scrollScene.setExternalTargets([{id:970001,text:'pure energy in motion',left:300,top:200,width:300,height:18}]);
  const runner = scrollScene.spiders[0];
  scrollScene.setWordSelection({targetId:970001, text:'energy', dx:40, dy:2, w:42, h:14});
  scrollScene.tear(runner, scrollScene.targets[0]);
  if (!runner.metabolism) throw Error('scroll-scene grant');
  scrollScene.setExternalTargets([{id:970001,text:'pure energy in motion',left:300,top:150,width:300,height:18}]);
  if (!runner.metabolism || runner.metabolism.fastFade) throw Error('scroll rebuild must retain an earned state');
  scrollScene.setExternalTargets([{id:980001,text:'replacement page',left:300,top:200,width:200,height:18}]);
  if (!runner.metabolism || runner.metabolism.fastFade) throw Error('changed target ids alone must not revoke an earned state');
  scrollScene.resetExternalPage();
  if (!runner.metabolism || !runner.metabolism.fastFade) throw Error('true page change must begin fast fade');
  const walkProbe = (seed, word, opts = {}) => {
    const sc = new Crawler.Scene(seed, Object.assign({count:1}, opts));
    sc.resize(1440,900,8.4,14);
    sc.setExternalTargets([{id:960001, text:'the ' + word + ' of motion', left:400, top:300, width:300, height:18}]);
    const sp = sc.spiders[0];
    if (word) {
      sc.setWordSelection({targetId:960001, text:word, dx:80, dy:2, w:40, h:14});
      sc.tear(sp, sc.targets[0]);
      if (!sp.metabolism) throw Error('walk probe grant ' + word);
    }
    sp.x = 200; sp.y = 450; sp.angle = 0; sp.vx = sp.vy = 0;
    sp.state = 'WALK'; sp.until = sc.time + 999; sp.target = {x:1200, y:450};
    const keepWalking = () => {
      if (!sp.target) sp.target = {x:1200, y:450};
      if (sp.state !== 'WALK') { sp.state = 'WALK'; sp.until = sc.time + 999; }
    };
    for (let i = 0; i < 90; i++) { sc.time += 1/30; sp.move(sc, 1/30); keepWalking(); }
    const sx = sp.x;
    for (let i = 0; i < 60; i++) {
      const dt = i % 2 ? 1/20 : 1/60;
      sc.time += dt;
      sp.move(sc, dt);
      keepWalking();
      for (const leg of sp.legs)
        if (![leg.foot.x, leg.foot.y, sp.x, sp.y].every(Number.isFinite)) throw Error('metabolic walk invalid feet');
    }
    return { moved: sp.x - sx, mult: sp.metabolism ? sp.metabolism.speed : 1 };
  };
  const base = walkProbe(201, null);
  const speedy = walkProbe(201, 'energy'), heavy = walkProbe(201, 'gravity'), tinted = walkProbe(201, 'colour');
  if (Math.abs(speedy.mult - 1.25) > 1e-6 || Math.abs(heavy.mult - 0.78) > 1e-6 || tinted.mult !== 1)
    throw Error('walk probe multipliers');
  if (Math.abs(speedy.moved / base.moved - 1.25) > 0.08) throw Error('energized distance ratio ' + (speedy.moved/base.moved).toFixed(3));
  if (Math.abs(heavy.moved / base.moved - 0.78) > 0.1) throw Error('weighted distance ratio ' + (heavy.moved/base.moved).toFixed(3));
  if (Math.abs(tinted.moved - base.moved) > base.moved * 0.05) throw Error('pigmented must not change speed');
  const baseFast = walkProbe(202, null, {speed: 1.6});
  const fastEnergized = walkProbe(202, 'energy', {speed: 1.6});
  if (Math.abs(fastEnergized.moved / baseFast.moved - 1.25) > 0.08)
    throw Error('fast+energized ratio ' + (fastEnergized.moved / baseFast.moved).toFixed(3));
  const baseSlow = walkProbe(203, null, {speed: 0.55});
  const slowWeighted = walkProbe(203, 'gravity', {speed: 0.55});
  if (Math.abs(slowWeighted.moved / baseSlow.moved - 0.78) > 0.1)
    throw Error('slow+weighted ratio ' + (slowWeighted.moved / baseSlow.moved).toFixed(3));
  const technical = new Crawler.Scene(5, {});
  technical.resize(1440,900,8.4,14);
  if (!technical.targets.some(t => t.color)) throw Error('technical targets carry kind colors');
  function paceTest(paceValue) {    const pacer = Crawler.scrollPacer(4242, paceValue);
    let position = 0, backward = false, frames = 0;
    for (; frames < 36000 && !pacer.done; frames++) {
      const next = pacer.update(1/30, 5000, 900);
      if (next < position - 1e-6) backward = true;
      position = next;
    }
    if (!pacer.done || position < 4975) throw Error('scroll pacer reaches the bottom');
    return { frames, backward, position };
  }
  const normal = paceTest(1), fast = paceTest(1.6), slow = paceTest(0.55);
  if (!normal.backward) throw Error('human scroll includes re-reads');
  if (!(fast.frames < normal.frames && normal.frames < slow.frames)) throw Error('scroll pace ordering');
  const repeat = paceTest(1);
  if (repeat.frames !== normal.frames || repeat.position !== normal.position) throw Error('scroll pacer determinism');
  extraction.resize(1440,900,8.4,14);
  const source = extraction.targets.find(target => target.text.length > 38);
  extraction.tear(extraction.spiders[0], source);
  const fragment = extraction.fragments[0];
  if (!fragment || fragment.text.length > 38 || !source.text.includes(fragment.text)) throw Error('bounded source fragment');
  for (const [category, title, id, lead, follow, url, revision, date] of Crawler.wikipediaArticles) {
    if (!['systems','data'].includes(category) || !title || !id.startsWith('WP-') || !lead ||
      !url.startsWith('https://en.wikipedia.org/wiki/') || !revision || !date) throw Error('Wikipedia source metadata');
    const doc = Crawler.documents.find(item => item[2] === id);
    const text = Crawler.documentLines(doc, 140, 1).flat().map(token => token.text).join(' ');
    if (text.indexOf(lead) < 0 || (follow && text.indexOf(lead) > text.indexOf(follow))) throw Error('Wikipedia excerpt order');
  }
  function simulate() {
    const scene = new Crawler.Scene(9247, {count:3});
    scene.resize(1440,900,8.4,14);
    let maxThreads=0, maxFragments=0, groups=new Set(), tinted=false;
    for (let i=0; i<54000; i++) {
      if (i===17000) scene.resize(280,180,5.4,9);
      if (i===24000) scene.resize(1920,1080,8.4,14);
      scene.advance(1/30);
      tinted ||= scene.spiders.some(spider => spider.color);
      for (const spider of scene.spiders) {
        if(spider.legs.length!==8) throw Error('leg count');
        if(!Number.isFinite(spider.x+spider.y+spider.angle)) throw Error('body geometry');
        if (spider.color && !/^#[0-9a-f]{6}$/.test(spider.color)) throw Error('tint color format');
        const moving = spider.legs.filter(leg=>leg.progress<1);
        const mixed = new Set(moving.map(leg=>leg.group)).size>1;
        if (mixed && !moving.some(leg=>leg.rescue) && !moving.every(leg=>leg.socket===0)) throw Error('gait support');
        for (const leg of moving) groups.add(leg.group);
      }
      maxThreads=Math.max(maxThreads,scene.threads.length);
      maxFragments=Math.max(maxFragments,scene.fragments.length);
    }
    if(!scene.tears || !scene.launches || !scene.revisions || groups.size!==2) throw Error('effects or gait absent');
    if(!tinted) throw Error('spider tint from touched content absent');
    if(maxThreads>4 || maxFragments>5 || scene.rows.length>180 || scene.targets.length>600) throw Error('resource bound');
    return JSON.stringify({tears:scene.tears, threads:scene.launches, revisions:scene.revisions,maxThreads,maxFragments,position:scene.spiders[0].x});
  }
  const first = simulate();
  if(first!==simulate()) throw Error('seed repeatability');
  const refined = new Crawler.Scene(77, {count:2});
  refined.resize(1440,900,8.4,14);
  for (let i=0;i<600;i++) refined.advance(1/30);
  for (const spider of refined.spiders) {
    for (const leg of spider.legs) {
      Crawler.solve(leg.hip.x, leg.hip.y, leg.foot.x, leg.foot.y, leg.upper, leg.lower, -leg.side, leg.solution);
      const [kx,ky,fx,fy] = leg.solution;
      if (![kx,ky,fx,fy].every(Number.isFinite)) throw Error('IK solution finite');
      if (Math.hypot(kx-leg.hip.x,ky-leg.hip.y) > leg.upper+1e-6) throw Error('upper segment overreach');
      if (Math.hypot(fx-kx,fy-ky) > leg.lower+1e-6) throw Error('lower segment overreach');
      if (Crawler.distance({x:fx,y:fy}, leg.foot) > leg.upper*0.14) throw Error('IK endpoint left stranded beyond solver correction');
    }
    const lean = spider.unit * 0.09;
    if (Math.abs(spider.leanX) > lean + 1e-6 || Math.abs(spider.leanY) > lean + 1e-6) throw Error('lean bound');
    if (!(spider.dip >= 0 && spider.dip <= 1.5 + 1e-6)) throw Error('dip bound');
  }
  const idle = new Crawler.Scene(78, {count:1});
  idle.resize(1200,800,8.4,14);
  const calm = idle.spiders[0];
  calm.state = 'IDLE';
  calm.until = idle.time + 30;
  calm.target = null;
  for (const leg of calm.legs) { leg.progress = 1; leg.delay = 0; leg.target = null; }
  for (let i=0;i<45;i++) idle.advance(1/30);
  const planted = calm.legs.map(leg=>leg.foot.x.toFixed(4)+','+leg.foot.y.toFixed(4)).join('|');
  for (let i=0;i<60;i++) idle.advance(1/30);
  if (planted !== calm.legs.map(leg=>leg.foot.x.toFixed(4)+','+leg.foot.y.toFixed(4)).join('|'))
    throw Error('planted feet must stay fixed while the body is idle');
  idle.noteScroll(6);
  const pre = calm.legs.map(leg=>leg.foot.y);
  idle.advance(1/30);
  calm.legs.forEach((leg,i)=>{
    if (Math.abs(leg.foot.y - (pre[i]-6)) > 0.01) throw Error('planted feet must follow document scroll');
  });
  idle.noteScroll(900);
  idle.advance(1/30);
  if (idle.scrollDY !== 0) throw Error('scroll jump must be ignored, not glued');
  let maxDelay = 0;
  for (let i=0;i<2400;i++) {
    idle.advance(1/30);
    for (const leg of calm.legs) if (leg.delay > 0) maxDelay = Math.max(maxDelay, leg.delay);
  }
  if (maxDelay > 0.2) throw Error('stagger window too wide');
  for (const [w,h,steps] of [[800,600,900],[2560,1440,700]]) {
    const wide = new Crawler.Scene(79, {count:3});
    wide.resize(w,h,8.4,14);
    for (let i=0;i<steps;i++) wide.advance(i%7===0 ? 0.08 : (i%3===0 ? 1/120 : 1/30));
    for (const spider of wide.spiders) {
      if (!Number.isFinite(spider.x+spider.y+spider.angle+spider.leanX+spider.leanY)) throw Error('frame delta stability');
      if (spider.legs.length !== 8) throw Error('small viewport leg count');
      for (const leg of spider.legs) {
        if (!Number.isFinite(leg.foot.x+leg.foot.y)) throw Error('foot finite under mixed deltas');
        if (Crawler.distance(leg.hip, leg.foot) > (leg.upper+leg.lower)*1.06) throw Error('planted foot beyond IK reach');
      }
    }
  }
  globalThis.result=first;
`, context);
assert.ok(context.result);
vm.runInContext(`
  const rs = new Crawler.Scene(55, {count:2});
  rs.resize(1440,900,8.4,14);
  rs.setExternalTargets([
    {id:1,text:'',left:400,top:300,width:200,height:120,color:'#eac277'},
    {id:2,text:'quantum energy network',left:300,top:500,width:200,height:18}]);
  for (let i = 0; i < 90; i++) rs.advance(1/30);
  const imgTarget = rs.targets.find(t => t.id === 1);
  const wordTarget = rs.targets.find(t => t.id === 2);
  const leg = rs.spiders[0].legs[0];
  leg.target = imgTarget;
  leg.foot.x = imgTarget.x; leg.foot.y = imgTarget.y;
  rs.noteGrip(rs.spiders[0], leg);
  rs.sampleImage(rs.spiders[0], imgTarget);
  const wleg = rs.spiders[0].legs[1];
  wleg.target = wordTarget;
  wleg.foot.x = wordTarget.x; wleg.foot.y = wordTarget.y;
  rs.nextWordReactionTime = 0;
  if (!rs.noteWordReaction(rs.spiders[0], wleg)) throw Error('render fixture reaction missing');
  for (let i = 0; i < 20; i++) rs.advance(1/30);
  const paths = Crawler.vectors(rs);
  if (!paths.length) throw Error('no paths rendered');
  let shadows = 0, reactions = 0;
  for (const path of paths) {
    if (path.length < 6) throw Error('short path tuple');
    const [color, width, alpha, points] = path;
    if (!(width > 0) || !(alpha >= 0 && alpha <= 1)) throw Error('bad path style');
    for (let i = 0; i < points.length; i += 2) {
      if (!Number.isFinite(points[i]) || !Number.isFinite(points[i+1])) throw Error('non-finite render coordinate');
    }
    if (color === '#000000') shadows++;
  }
  if (shadows < 10) throw Error('shadow pass missing, got ' + shadows);
  rs.spiders[0].metabolize({kind:'energized', ink:'#7de1eb', speed:1.25, duration:8}, rs.time, ++rs.tears,
    {x:wordTarget.x, y:wordTarget.y});
  for (let i = 0; i < 36; i++) rs.advance(1/30);
  const metaPaths = Crawler.vectors(rs);
  if (!metaPaths.length) throw Error('no paths rendered with metabolism');
  for (const path of metaPaths) {
    if (path.length < 6) throw Error('short path tuple');
    const [color, width, alpha, points] = path;
    if (!(width > 0) || !(alpha >= 0 && alpha <= 1)) throw Error('bad path style');
    for (let i = 0; i < points.length; i += 2) {
      if (!Number.isFinite(points[i]) || !Number.isFinite(points[i+1])) throw Error('non-finite metabolic render coordinate');
    }
  }
  if (metaPaths.length - paths.length > Crawler.fx.tupleBudget) throw Error('metabolism path budget exceeded');
  if (rs.lastFx && rs.lastFx.tuples > Crawler.fx.tupleBudget) throw Error('effect tuple budget exceeded');
  if (rs.lastFx && rs.lastFx.vertices > Crawler.fx.vertexBudget) throw Error('effect vertex budget exceeded');
  const motifFlows = metaPaths.filter(p => p[0] === '#c9f6fb').length;
  if (rs.spiders[0].metabolism && rs.spiders[0].metabolism.kind === 'energized' && motifFlows < 1)
    throw Error('energized flow motif missing');
  globalThis.renderShadows = shadows;
  globalThis.renderPaths = paths.length;
  globalThis.renderFx = { tuples: rs.lastFx.tuples, vertices: rs.lastFx.vertices };
  const neutralHex = new Crawler.Scene(4243, {count:1});
  neutralHex.resize(1440,900,8.4,14);
  for (let i = 0; i < 30; i++) neutralHex.advance(1/30);
  const calmHex = neutralHex.spiders[0];
  calmHex.state = 'IDLE'; calmHex.until = neutralHex.time + 30; calmHex.target = null;
  for (const leg of calmHex.legs) { leg.progress = 1; leg.delay = 0; leg.target = null; }
  const nPaths = Crawler.vectors(neutralHex);
  const fills = nPaths.filter(p => p[5] === '#101820');
  if (fills.length !== 2) throw Error('expected two connected body polygons, got ' + fills.length);
  const setA = new Set();
  for (let i = 0; i < fills[0][3].length; i += 2)
    setA.add(fills[0][3][i].toFixed(3) + '|' + fills[0][3][i+1].toFixed(3));
  let shared = 0;
  for (let i = 0; i < fills[1][3].length; i += 2)
    if (setA.has(fills[1][3][i].toFixed(3) + '|' + fills[1][3][i+1].toFixed(3))) shared++;
  if (shared !== 2) throw Error('shared seam endpoints must coincide exactly, got ' + shared);
  const limbs = nPaths.filter(p => p[0] === '#cdd9e1').length;
  if (limbs !== 16) throw Error('expected 16 single-stroke leg segments, got ' + limbs);
  const hinges = nPaths.filter(p => p[0] === '#dfe7ed').length;
  if (hinges !== 8) throw Error('expected 8 round knee rings, got ' + hinges);
  const hipDots = nPaths.filter(p => p[0] === '#b8c4cc').length;
  const footDots = nPaths.filter(p => p[0] === '#aabbc4').length;
  if (hipDots !== 8 || footDots !== 8) throw Error('expected 8 hip and 8 foot dots, got ' + hipDots + '/' + footDots);
  const hexScene = new Crawler.Scene(4242, {count:3});
  hexScene.resize(1440,900,8.4,14);
  const kinds = ['energized', 'weighted', 'pigmented'];
  const kindWords = { energized: 'energy', weighted: 'gravity', pigmented: 'art', focused: 'network' };
  for (let s = 0; s < hexScene.spiders.length && s < 3; s++) {
    hexScene.time += 4;
    hexScene.spiders[s].metabolize(hexScene.metabolicEntryFor(kindWords[kinds[s]]), hexScene.time, ++hexScene.tears, null);
  }
  if (!hexScene.spiders[0].metabolism) throw Error('three-spider grants');
  let windowA = 0, windowB = 0;
  for (let i = 0; i < 1200; i++) {
    hexScene.advance(1/30);
    const frame = Crawler.vectors(hexScene);
    if (hexScene.lastFx.tuples > Crawler.fx.tupleBudget) throw Error('tuple budget exceeded at frame ' + i);
    if (hexScene.lastFx.vertices > Crawler.fx.vertexBudget) throw Error('vertex budget exceeded at frame ' + i);
    if (i < 600) windowA = Math.max(windowA, hexScene.lastFx.tuples);
    else windowB = Math.max(windowB, hexScene.lastFx.tuples);
    for (const path of frame) {
      for (let k = 0; k < path[3].length; k += 2)
        if (!Number.isFinite(path[3][k]) || !Number.isFinite(path[3][k+1])) throw Error('non-finite hex coordinate');
    }
  }
  if (windowB > windowA + 2) throw Error('effect accumulation over time');
  for (const sp of hexScene.spiders) {
    if (sp.metabolism) throw Error('states must expire');
    if (Math.abs(sp.currentSpeed - 1) > 0.02) throw Error('speed must restore');
    if (sp.metabolicAlpha > 0.01) throw Error('tint must restore');
  }
  hexScene.resize(280,180,5.4,9);
  const tiny = Crawler.vectors(hexScene);
  for (const path of tiny) {
    if (!(path[1] > 0)) throw Error('tiny preview width');
    for (let k = 0; k < path[3].length; k += 2)
      if (!Number.isFinite(path[3][k]) || !Number.isFinite(path[3][k+1])) throw Error('non-finite preview coordinate');
  }
  if (hexScene.lastFx.tuples > Crawler.fx.tupleBudget) throw Error('preview tuple budget');
  globalThis.hexFx = { maxA: windowA, maxB: windowB };
`, renderContext);
if (!(renderContext.renderShadows >= 10)) throw Error('shadow count check failed');
console.log('Render check: ' + renderContext.renderPaths + ' paths, ' + renderContext.renderShadows +
  ' shadow paths, fx ' + renderContext.renderFx.tuples + ' tuples/' + renderContext.renderFx.vertices +
  ' vertices, all coordinates finite');
console.log('Engine: 30 simulated minutes twice, two resizes per run, three spiders:', context.result);
