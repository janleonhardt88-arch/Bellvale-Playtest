// Coordinates are measured along the shared edge. Both maps use the same lane.
export function connectRoads(zones) {
  function connect(from,to,side,at,lock) {
    const back=side==='east'?'west':'north';
    zones[from].roads.push({side,at,toZone:to,lock});
    if(to!=='sanctum') zones[to].roads.push({side:back,at,toZone:from});
  }
  for(const z of Object.values(zones)) z.roads=[];
  connect('village','birch','south',288);
  connect('birch','amber','east',320);
  connect('birch','hollow','south',302);
  connect('amber','quarry','south',550);
  connect('amber','coast','east',315);
  connect('hollow','quarry','east',325);
  connect('village','coast','south',745,'ferry');
  connect('coast','ash','east',310);
  connect('ash','pass','east',344);
  connect('pass','grave','east',315,'seals');
  connect('brook','ruins','east',205);
  connect('ruins','sanctum','east',298);
  connect('ruins','village','south',385);
  zones.village.roads.find(r=>r.toZone==='ruins').lock='shortcut';
}

export function openRoads(zone,state) {
  return zone.roads.filter(r=>!r.lock || r.lock==='seals' || state.flags[r.lock]);
}

// Open only the outer wall, leaving water, props and internal collision untouched.
export function splitBorder(wall,roads) {
  let parts=[wall];
  for(const {side,at} of roads) {
    const vertical=side==='west'||side==='east';
    const axis=vertical?'y':'x', size=vertical?'h':'w';
    if(vertical ? wall.w>=200 || (side==='west'?wall.x!==0:wall.x+wall.w!==1024)
                : wall.h>=200 || (side==='north'?wall.y!==0:wall.y+wall.h!==640)) continue;
    parts=parts.flatMap(p=>{
      const end=p[axis]+p[size];
      if(end<=at-58||p[axis]>=at+58)return [p];
      return [{...p,[size]:at-58-p[axis]},{...p,[axis]:at+58,[size]:end-at-58}].filter(a=>a[size]>0);
    });
  }
  return parts;
}

export function roadEnd(side,at) {
  if(side==='north')return [at,99];
  if(side==='south')return [at,606];
  return [side==='west'?32:992,at];
}

export function arrival(side,x,y) {
  if(side==='north')return [x,554];
  if(side==='south')return [x,161];
  return [side==='west'?920:104,y];
}
