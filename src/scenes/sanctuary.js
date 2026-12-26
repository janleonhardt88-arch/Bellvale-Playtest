// The same wind-up, locked line and dash teach the boar and the Guardian.
const boss = e => e.kind === 'mossbell_boss';
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
function enter(e, mode, seconds) {
  e.mode = mode;
  e.clock = seconds;
}

export function prepareHeavy(e) {
  e.phase = 1;
  e.rings = [];
  enter(e, 'watch', boss(e) ? 2 : 0.6);
}

function aim(e, h) {
  const d = Math.hypot(h.x-e.x, h.y-e.y);
  e.ax = d ? (h.x-e.x)/d : 0;
  e.ay = d ? (h.y-e.y)/d : 1;
}

function track(scene, e) {
  const g = scene.warning;
  const edge = (pos,dir,lo,hi) => Math.abs(dir)<.0001 ? Infinity : ((dir>0?hi:lo)-pos)/dir;
  const length = boss(e) ? Math.min(edge(e.x,e.ax,318,706),edge(e.y,e.ay,238,418)) : 236;
  const x = e.x + e.ax*length, y = e.y + e.ay*length;
  g.lineStyle(boss(e) ? 48 : 30, 0x991b17, .24).lineBetween(e.x,e.y,x,y);
  g.lineStyle(3, e.mode === 'lock' ? 0xffe6a3 : 0xe34929, .96).lineBetween(e.x,e.y,x,y);
  if(e.mode==='lock' && e.clock<.19) {
    g.lineStyle(6,0xfffdcd,.92).lineBetween(e.x,e.y,x,y);
    g.lineStyle(2,0xffffff,1).strokeCircle(e.x,e.y,32);
  }
}

function impact(scene, e, p) {
  p.rung = true;
  p.sprite.setTint(0x84faff);
  scene.soundEngine.playSfx('bell');
  scene.cameras.main.shake(170, .008);
  scene._spawnSparks(p.x,p.y-25,0xffde72,22);
  scene._spawnFloater(p.x,p.y-62,'DONG!', '#fff298');
  if (scene.props.every(prop => !prop.pillar || prop.rung)) {
    e.phase = 2;
    e.shellCracked = true;
    // Both pillars recede into the floor, clearing all four knockback lanes.
    for (const bell of scene.props.filter(prop => prop.pillar)) {
      bell.sprite.setAlpha(.38).setDepth(4);
      scene.solids = scene.solids.filter(s => s.x !== bell.x-bell.solid.rx || s.y !== bell.y+bell.solid.oy-bell.solid.ry);
    }
    scene.hud.toast('Shell broken! Roll through the waves.', 1800);
  }
  enter(e, 'return', 1.4);
}

function resonance(scene, e, dt, d) {
  const g = scene.warning;
  if (e.clock <= 0) {
    e.rings.push({r:0, spent:!!e.evadedPulse});
    e.evadedPulse=false;
    scene.soundEngine.playSfx('wave');
    enter(e, 'pulse', e.hp > 48 ? 2.45 : 1.65);
  }
  if (e.clock < .88) {
    g.lineStyle(3,0xffaa42,1).strokeCircle(e.x,e.y,18+e.clock*62);
    g.lineStyle(2,0xffffba,1).strokeCircle(e.x,e.y-40,12+e.clock*14);
  }
  let hit = false;
  for (const ring of e.rings) {
    ring.r += dt*190;
    g.lineStyle(9,0x126782,.65).strokeCircle(e.x,e.y,ring.r);
    g.lineStyle(4,0x92ffff,1).strokeCircle(e.x,e.y,ring.r);
    if (!ring.spent && ring.r >= d-9) {
      ring.spent = true;
      hit = true;
    }
  }
  e.rings = e.rings.filter(w => w.r < 340);
  return hit;
}

// Returns whether this frame carries a damaging collision. The scene owns
// invulnerability, armour, knockback and recovery at the inn.
export function stepHeavy(scene,e,dt) {
  const h = scene.hero;
  const big = boss(e);
  const d = Math.hypot(h.x-e.x,h.y-e.y);
  let hit = false;
  e.clock -= dt;
  if (e.staggered) {
    if (e.clock > 0) {
      e.sprite.setFrame(0).setTint(0xffcb71);
      return false;
    }
    e.staggered = false;
    enter(e,'watch',.55);
  }
  if (big) {
    const left = scene.props.filter(p=>p.pillar && !p.rung);
    const travel = Math.max(0,d-9)/190;
    const impactIn = Math.min(e.clock+travel,...e.rings.filter(w=>!w.spent).map(w=>travel-w.r/190));
    const cue = e.phase === 1 ? 'Lure into bells  ' + (2-left.length) + '/2'
      : e.mode !== 'pulse' ? 'Shell broken' : impactIn < .24 ? 'ROLL!'
      : impactIn < .95 ? 'Wave coming' : 'Strike the heart';
    const warn = e.phase===2 && e.mode==='pulse' && impactIn<.24;
    if (warn && !e.warned) scene.soundEngine.playSfx('roll_warning');
    e.warned = warn;
    if (warn) {
      scene.warning.lineStyle(3,0xffed91,1).strokeEllipse(h.x,h.y,44,19);
    }
    scene.hud.setBossBar(true,'Mossbell  ·  '+cue,e.hp/e.maxHp);
    for (const p of left) {
      scene.warning.lineStyle(3,0xffd24b,.92).strokeEllipse(p.x,p.y,68,31);
    }
  }
  if (e.mode === 'watch') {
    if (big || d < 245) {
      aim(e,h);
      if (e.clock <= 0) {
        e.evadedDash=false;
        enter(e,'aim',big ? 1.45 : .68);
      }
    }
  } else if (e.mode === 'aim' || e.mode === 'lock') {
    if (e.mode === 'aim') aim(e,h);
    track(scene,e);
    if (e.clock <= 0) {
      if (e.mode === 'aim') {
        enter(e,'lock',big ? .65 : .42);
        scene.soundEngine.playSfx('clink');
      } else enter(e,'dash',big ? 1.55 : .8);
    }
  } else if (e.mode === 'dash') {
    const step = (big ? 320 : 295)*dt;
    if (big) {
      e.x += step*e.ax;
      e.y += step*e.ay;
      const p = scene.props.find(p => p.pillar && !p.rung && Math.hypot(p.x-e.x,p.y-e.y)<46);
      if (p) impact(scene,e,p);
      else if (e.clock<=0 || e.x<316 || e.x>708 || e.y<234 || e.y>420) enter(e,'return',1.45);
    } else {
      scene._moveEntity(e,step*e.ax,step*e.ay,14);
      if (e.clock<=0) enter(e,'watch',1.15);
    }
    hit = !e.evadedDash && e.mode==='dash' && d < (big ? 38 : 28);
  } else if (e.mode === 'return') {
    const tx = e.homeX, ty = e.phase === 2 ? 326 : e.homeY;
    const oldX = e.x;
    const k = clamp(dt/Math.max(.01,e.clock+dt),0,1);
    e.x += (tx-e.x)*k;
    e.y += (ty-e.y)*k;
    e.sprite.rotation += (e.x-oldX)/35;
    if (e.clock<=0) enter(e,e.phase===2 ? 'pulse' : 'watch',e.phase===2 ? 1.6 : .9);
  } else if (e.mode === 'pulse') {
    hit = resonance(scene,e,dt,d);
  }
  const rolling = e.mode==='dash';
  if (big) {
    // Rebound above the floor, then unfold on landing. Only the fast ground roll hurts.
    const returning = e.mode==='return';
    const curled = rolling || returning;
    e.lift = returning ? 24*Math.sin(Math.PI*clamp(e.clock/1.4,0,1)) : 0;
    e.sprite.setFrame(curled ? 1 : e.phase===2 ? 2 : 0);
    e.sprite.setOrigin(.5,curled ? .62 : .94);
    if (rolling) e.sprite.rotation += dt*11*(e.ax<0?-1:1);
    else if (!returning) e.sprite.rotation = 0;
  } else {
    e.sprite.setFlipX(e.ax<0).setFrame(rolling ? 2 : ['aim','lock'].includes(e.mode) ? 1 : 0);
  }
  return hit;
}
