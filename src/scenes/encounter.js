// Contact is harmless. Only the committed part of a hop or rush connects.
export function stepSmall(s,e,dt) {
  const slime=e.kind==='slime';
  const dx=s.hero.x-e.x,dy=s.hero.y-e.y,d=Math.hypot(dx,dy);
  const duration=slime?.36:.29;
  e.lift=0;
  if(e.hopActive>0) {
    e.hopActive=Math.max(0,e.hopActive-dt);
    const t=1-e.hopActive/duration;
    const stride=(slime?146:255)*dt;
    s._moveEntity(e,e.hopDx*stride,e.hopDy*stride,slime?12:14);
    if(slime) e.lift=68*t*(1-t);
    if(!e.hopActive && slime)e.sprite.anims.play('slime_idle');
    if(!e.connected && Math.hypot(s.hero.x-e.x,s.hero.y-e.y)<(slime?26:29)){
      e.connected=true;
      return true;
    }
  } else if(e.wind>0) {
    e.wind-=dt;
    const x=e.x+e.hopDx*(slime?51:74), y=e.y+e.hopDy*(slime?51:74);
    const g=s.warning;
    g.lineStyle(2,0x542414,.9).strokeEllipse(x,y,42,18);
    g.lineStyle(2,e.wind<.13?0xfff8ac:0xf79442,.96).strokeEllipse(x,y,38,15);
    if(slime) e.sprite.anims.stop().setFrame(1);
    else e.lift=Math.sin(e.wind*65)*1.5;
    if(e.wind<=0){
      e.hopActive=duration;
      e.connected=!!e.evadedWindup;
      e.evadedWindup=false;
      e.hopTimer=slime? .75:.96;
      if(slime)e.sprite.anims.play('slime_hop',true);
      else s.soundEngine.playSfx('whip');
    }
  } else {
    e.hopTimer-=dt;
    if(!slime && d<208 && d>68){
      e.stride=(e.stride||0)+dt*20;
      e.lift=Math.abs(Math.sin(e.stride))*2;
      s._moveEntity(e,dx/d*e.speed*dt,dy/d*e.speed*dt,14);
    }
    if(!slime) e.sprite.setFrame(Math.abs(dx)>=Math.abs(dy)?0:1).setFlipX(dx<0);
    if(e.hopTimer<=0 && d<(slime?212:78) && e.hurtTimer<=0) {
      e.wind=slime?.30:.47;
      e.hopDx=d?dx/d:1;
      e.hopDy=d?dy/d:0;
    }
  }
  return false;
}

export function imminent(e,h) {
  if(!e.alive || e.flipped || e.staggered || (e.kind==='mossbell_boss' && e.phase===1))return false;
  const dx=h.x-e.x,dy=h.y-e.y,d=Math.hypot(dx,dy);
  if(e.mode==='pulse')return e.rings.some(w=>!w.spent && d-w.r>=0 && d-w.r<52)
    || (e.clock<.13 && d<35);
  if(e.mode){
    if(e.mode!=='dash' && !(e.mode==='lock' && e.clock<.13))return false;
    return d<78 && dx*e.ax+dy*e.ay>=-10 && Math.abs(dx*e.ay-dy*e.ax)<34;
  }
  return d<49 && ((e.hopActive>0&&!e.connected) || (e.wind>0&&e.wind<.15));
}

export function separate(s,dt) {
  const list=s.enemies.filter(e=>e.alive && e.kind!=='mossbell_boss' && e.mode!=='dash' && !e.hopActive);
  function push(a,b,min,pair) {
    const dx=a.x-b.x,dy=a.y-b.y,d=Math.hypot(dx,dy);
    if(d>=min)return;
    const move=Math.min(min-d,150*dt)*(pair?.5:1);
    const x=d?dx/d*move:move,y=d?dy/d*move:0;
    s._moveEntity(a,x,y,13);
    if(pair)s._moveEntity(b,-x,-y,13);
  }
  for(const [i,e] of list.entries()){
    if(s.hero.state!=='dodge')push(e,s.hero,27,false);
    for(let j=0;j<i;j++)push(e,list[j],33,true);
  }
}
