import { ZONES } from '../core/worldData.js';
import { roadEnd } from '../core/roads.js';

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const horizontal=r=>r.side==='west'||r.side==='east';

// Overlap only the margins of the paintings. The two thresholds are a few
// strides apart so stopping or turning on the boundary never bounces the hero.
export function offset(r) {
  if(r.toZone==='sanctum') return [674,0];
  const stride=r.legacy?900:928;
  if(horizontal(r)) return [r.side==='east'?stride:-stride,0];
  return [0,r.side==='south'?480:-480];
}

export function connections(room) {
  return room.roads.concat(room.zone.portals.map(p=>({
    ...p,side:p.x<100?'west':'east',at:p.y+p.h/2,legacy:true
  })));
}

function moveLayer(room,dx,dy) {
  for(const obj of room.worldGroup.getChildren()) {
    obj.setPosition(obj.x+dx,obj.y+dy);
    if(obj.depth>7 && obj.depth<790) obj.setDepth(Math.max(8,Math.min(789,obj.y)));
  }
  for(const r of room.roads) r.label.setVisible(false);
}

function dispose(room) {
  room.worldGroup.destroy(true);
}

// Include the road surfaces in the same terrain sample as the painted ground.
function paint(ctx,room,x,y) {
  ctx.save();
  ctx.translate(x,y);
  ctx.drawImage(room.ground.texture.getSourceImage(),0,0);
  for(const {path} of room.roads) {
    ctx.save();
    ctx.translate(path.x,path.y);
    ctx.rotate(path.rotation);
    ctx.globalAlpha=path.alpha;
    ctx.drawImage(path.texture.getSourceImage(),-path.displayWidth,-path.displayHeight/2,path.displayWidth,path.displayHeight);
    ctx.restore();
  }
  ctx.restore();
}

// A spatial join of the two existing map textures. It never changes with time.
function join(scene,first,second,dx,dy) {
  const w=1024-Math.abs(dx),h=640-Math.abs(dy);
  const x=Math.max(0,dx),y=Math.max(0,dy);
  const key='landscape-join';
  const tex=scene.textures.exists(key)?scene.textures.get(key):scene.textures.createCanvas(key,w,h);
  tex.setSize(w,h);
  const ctx=tex.context;
  ctx.clearRect(0,0,w,h);
  paint(ctx,second,dx-x,dy-y);
  ctx.globalCompositeOperation='destination-in';
  const mask=ctx.createLinearGradient(dx<0?w:0,dy<0?h:0,dx>0?w:0,dy>0?h:0);
  mask.addColorStop(0,'transparent');
  mask.addColorStop(1,'black');
  ctx.fillStyle=mask;
  ctx.fillRect(0,0,w,h);
  ctx.globalCompositeOperation='destination-over';
  const under=scene.landscape.under;
  under.width=w; under.height=h;
  paint(under.getContext('2d'),first,-x,-y);
  ctx.drawImage(under,0,0);
  ctx.globalCompositeOperation='source-over';
  tex.refresh();
  return scene.add.image(x,y,key).setOrigin(0).setDepth(1.5);
}

export class Landscape {
  constructor(scene) {
    this.s=scene;
    this.under=document.createElement('canvas');
  }

  clearNeighbor() {
    if(!this.other) return;
    dispose(this.other);
    this.strip.destroy();
    this.other=null;
    this.dx=this.dy=0;
  }

  prepare(r) {
    if(this.other?.zone.id===r.toZone) return;
    this.clearNeighbor();
    const [dx,dy]=offset(r);
    const s=this.s;
    this.other=s._buildRoom(ZONES[r.toZone]);
    this.dx=dx; this.dy=dy;
    this.strip=join(s,s,this.other,dx,dy);
    moveLayer(this.other,dx,dy);
  }

  cross(r) {
    this.prepare(r);
    const s=this.s,cam=s.cameras.main;
    const {dx,dy}=this;
    // Keep both sets of sprites alive, including the fight the player just left.
    const old={};
    for(const k of Object.keys(this.other)) old[k]=s[k];
    moveLayer(old,-dx,-dy);
    moveLayer(this.other,-dx,-dy);
    Object.assign(s,this.other);
    this.other=old;
    this.dx=-dx; this.dy=-dy;
    this.strip.setPosition(this.strip.x-dx,this.strip.y-dy);
    cam.setScroll(cam.scrollX-dx,cam.scrollY-dy);
    const h=s.hero;
    h.x-=dx; h.y-=dy;
    if(!r.legacy) {
      if(horizontal(r)) h.y=clamp(h.y,r.at-48,r.at+48);
      else h.x=clamp(h.x,r.at-48,r.at+48);
    }
    s._placeHeroSprite();
    s._enterRoom(h.x,h.y,true);
  }

  frame(snap=false) {
    const s=this.s,cam=s.cameras.main,h=s.hero;
    const boss=s.zone.id==='sanctum';
    const villageLead=Math.round(cam.height*.20);
    const nearEdge=Math.min(h.x,s.mapW-h.x,h.y,s.mapH-h.y);
    const lead=s.zone.id==='village'?18+(villageLead-18)*clamp((nearEdge-104)/135,0,1):18;
    const maxX=s.mapW-cam.width,maxY=s.mapH-cam.height;
    const tx=(boss?512:h.x)-cam.width/2, ty=(boss?320:h.y-lead)-cam.height/2;
    let x=clamp(tx,0,maxX), y=clamp(ty,0,maxY);
    let next=null,best=0;
    for(const r of s.links) {
      const [ex,ey]=roadEnd(r.side,r.at);
      const side=horizontal(r);
      const dist=side?Math.abs(ex-h.x):Math.abs(ey-h.y);
      const across=side?Math.abs(ey-h.y):Math.abs(ex-h.x);
      const range=side?Math.min(445,cam.width*.56):245;
      const weight=clamp((range-dist)/(range*.72),0,1)*clamp((175-across)/100,0,1);
      if(weight>best) { next=r; best=weight; }
    }
    // When leaving a junction, bring the camera back inside this map before
    // exchanging the adjacent scenery. This avoids exposing an empty corner.
    const inside=cam.scrollX>=-.5&&cam.scrollX<=maxX+.5&&cam.scrollY>=-.5&&cam.scrollY<=maxY+.5;
    if(next && (snap || inside || !this.other || this.other.zone.id===next.toZone)) {
      this.prepare(next);
      if(horizontal(next)) x+=(tx-x)*best;
      else y+=(ty-y)*best;
      if(next.toZone==='sanctum') {
        const entry=clamp((h.x-780)/212,0,1);
        const ahead=Math.min(cam.width*.30,512-(992-this.dx));
        x+=entry*entry*ahead;
        y+=(clamp(320-cam.height/2,0,maxY)-y)*entry;
      }
    } else if(!next && inside) this.clearNeighbor();
    const ease=(v,t)=>snap||Math.abs(v-t)<.55?t:v+clamp((t-v)*.14,-6,6);
    cam.setScroll(ease(cam.scrollX,x),ease(cam.scrollY,y));
  }
}
