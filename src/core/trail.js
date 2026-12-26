// The old salt road. Connections are bidirectional, including unlockable shortcuts.
export const landscapes = ['birch','amber','hollow','quarry','coast','ash','pass','grave'];
const rooms = {
  birch: ['Birchwood', 'Pip carved a fox on this little wooden boat. Take it back to Pip.', 'slime slime', 692,193],
  amber: ['Amber Rise', 'A letter from Veit. “I handed Brandolf the crown. I thought it would bring her back.”', 'fang slime', 318,438],
  hollow: ['Lantern Hollow', 'A dragon tooth, warm after a hundred winters. The first seal breaks.', 'fang fang', 742,232],
  quarry: ['Bone Quarry', 'Bram’s missing tongs. The jaws are still clamped around a sliver of dragon bone.', 'bruiser beetle', 532,196],
  coast: ['Saltstrand', 'A ferryman’s docket. One passenger, one crown and a hold full of bones. No return ticket.', '', 680,397],
  ash: ['Cinder Road', 'A scale of black glass. The second seal breaks. Something stirs above the snow.', 'bruiser fang', 710,210],
  pass: ['White Pass', 'A saddle buckle inscribed “Morgenrot”. The last seal breaks. The red mountain calls.', 'fang beetle fang', 300,208],
  grave: ['Red Crags', 'Brandolf’s last order. “When she wakes, saddle her. Whatever comes back.” Take the page to Maren.', 'fang bruiser fang', 738,300]
};

const tree=(x,y)=>({key:'tree_lush',x,y,solid:{rx:23,ry:14,oy:-8}});
const rock=(x,y)=>({key:'boulder',x,y,solid:{rx:19,ry:12,oy:-7}});
const bone=(x,y)=>({key:'skull',x,y,solid:{rx:28,ry:14,oy:-12}});
// Sign, obstacles and starting positions. Keep clear approaches to both sides of each arch.
const layouts={
  birch:[[244,285],[tree(392,234),tree(465,460),tree(548,437),rock(610,422)],[[442,325],[653,346]]],
  amber:[[295,384],[rock(379,277),tree(416,245),tree(700,452),tree(785,442)],[[638,235],[457,407]]],
  hollow:[[266,407],[tree(550,268),tree(474,228),bone(351,414),bone(629,443)],[[465,391],[695,194]]],
  quarry:[[185,190],[rock(295,312),rock(337,335),rock(706,230),rock(675,251),bone(533,448)],[[474,286],[650,380]]],
  coast:[[289,396],[{key:'helm',x:562,y:421},rock(761,197)],[]],
  ash:[[239,213],[bone(305,429),rock(515,235),rock(572,244),rock(591,266)],[[504,407],[711,311]]],
  pass:[[229,422],[rock(405,265),rock(445,289),rock(538,443),rock(614,242),bone(726,391)],[[346,330],[567,300],[793,207]]],
  grave:[[191,191],[bone(405,205),bone(404,460),{key:'helm',x:779,y:297}],[[462,325],[660,393],[643,221]]]
};

export function buildTrail(zones, gate, walls) {
  for (const [id,[name,story,pack,x,y]] of Object.entries(rooms)) {
    const musicKey = ['birch','amber','coast'].includes(id) ? 'meadow' : 'brook';
    const safe = id==='coast';
    const rocky = ['quarry','ash','grave','pass'].includes(id);
    const [[sx,sy],props,positions]=layouts[id];
    zones[id] = {
      id,name,mapKey:'map_'+id,width:1024,height:640,musicKey,musicUrl:zones[musicKey].musicUrl,
      solids:walls(80,144,944,496),portals:[],npcs:[],
      props:[
        ...props,{key:'signpost',x:sx,y:sy,signText:directions[id]}
      ],
      critters:safe?[{kind:'cat',name:'Brine',x:458,y:350},{kind:'bird',x:560,y:270}]:[],
      bushes:rocky||safe?[]:[{x:x-33,y:y+15},{x:x-14,y:y+34},{x:x+16,y:y+35},{x:x+36,y:y+12}],
      chests:[{id,x,y,reward:{type:'bundle',gold:12,item:'honey_candy'},label:story+'  +12 G and candy if space.'}],
      enemies:pack?pack.split(' ').map((kind,i)=>({kind,x:positions[i][0],y:positions[i][1]})):[]
    };
  }
  function road(a,ax,ay,b,bx,by,lock) {
    zones[a].props.push({...gate(ax,ay,zones[b].name,b,bx,by+56),lock});
    zones[b].props.push(gate(bx,by,zones[a].name,a,ax,ay+56));
  }
  road('village',288,430,'birch',143,310);
  road('birch',880,310,'amber',140,407);
  road('birch',520,195,'hollow',140,390);
  road('amber',510,196,'quarry',147,392);
  road('amber',878,308,'coast',144,241);
  road('quarry',867,200,'hollow',870,370);
  road('village',745,441,'coast',523,201,'ferry');
  road('coast',880,313,'ash',140,310);
  road('ash',875,377,'pass',140,190);
  road('pass',873,310,'grave',140,310,'seals');
}

const directions = {
  birch:'East to Amber Rise. North to Lantern Hollow. Pip was playing under the trees in the northeast.',
  amber:'North to Bone Quarry. East to Saltstrand. The old courier buried a letter southwest of here.',
  hollow:'The hounds guard a tooth in the northeast. East to Bone Quarry. West to Birchwood.',
  quarry:'East to Lantern Hollow. West to Amber Rise. The smith left his tools on the north ledge.',
  coast:'Brine the cat knows where the ferryman hid his savings. North to the village. East to Cinder Road.',
  ash:'The obsidian scale lies in the northeast. White Pass is east. Dodge just as the hound springs, then strike.',
  pass:'Find the buckle in the northwest. The east arch needs the tooth, scale and buckle.',
  grave:'Brandolf left his last orders under guard. Defeat the pack to recover the page in the east.'
};

export function objectives(s) {
  const c=s.openedChests, f=s.flags;
  return [
    ['The bone pact', f.pageReturned?'Maren has the order. The village knows the truth.':
      c.grave?'Return Brandolf’s orders to Maren in the village.':
      !c.hollow?'Southwest village arch → Birchwood. Take the north arch to Lantern Hollow. Find the tooth in the northeast.':
      !c.ash?'From Birchwood head east through Amber Rise and Saltstrand. Search northeast Cinder Road for the scale.':
      !c.pass?'East of Cinder Road, find the saddle buckle in the northwest of White Pass.':
      'East of White Pass, defeat the pack at Red Crags and take the orders.'],
    ['The sanctuary',f.bossDefeated?'Guardian defeated. The ruins offer a rematch.':!s.hasWhip?'East of the village, open the chest in the north of Sunlit Meadow for the whip.':!f.bridgeLowered?'Go east to the brook. Strike the bridge switch with the whip.':'Cross the brook, enter the ruins and take the east arch. Bait the Guardian into both pillars.'],
    ['Pip’s boat',f.boatReturned?'Returned to Pip.':c.birch?'Bring the toy boat back to Pip.':'Search the northeast bushes in Birchwood, southwest of the village.'],
    ['Bram’s tongs',f.toolsReturned?'Bram improved your counters.':c.quarry?'Give Bram his tongs at the village forge.':'North from Amber Rise, search the north ledge of Bone Quarry.'],
    ['Clara’s keepsake',f.returnedLostBell?'Returned. The first boss hit is blocked.':f.foundLostBell?'Return to Clara at the inn.':'Look beyond the bridge at the brook, east of the meadow.']
  ];
}

export function marker(id,s) {
  const [done,found] = {elder:['pageReturned','grave'],kid:['boatReturned','birch'],smith:['toolsReturned','quarry'],innkeeper:['returnedLostBell',null]}[id] || [];
  if (!done || s.flags[done]) return null;
  if (found?s.openedChests[found]:s.flags.foundLostBell) return 'turnin';
  return s.flags['met_'+id] ? null : 'quest';
}
