// Coordinates are pixel units on the two 1254 px reference plates. Positive Z faces the viewer.
// Winding paths use real 3D capsule clearance, rather than flattened loops drawn over a rod.
const add = (a,b) => a.map((x,i)=>x+b[i]);
const sub = (a,b) => a.map((x,i)=>x-b[i]);
const scale = (v,s) => v.map(x=>x*s);
const length = v=>Math.hypot(...v);
const mix = (a,b,t)=>add(a,scale(sub(b,a),t));
const normal = v=>scale(v,1/length(v));
const TAU = 2*Math.PI;

function sample(count, fn) {
  return Array.from({length:count+1},(_,i)=>fn(i/count));
}
function cubic(a,b,c,d) {
  const n=Math.ceil((length(sub(b,a))+length(sub(c,b))+length(sub(d,c)))/3.7);
  return sample(Math.max(2,n),t=>mix(mix(mix(a,b,t),mix(b,c,t),t),mix(mix(b,c,t),mix(c,d,t),t),t));
}
function join(...segments) {
  return segments.flatMap((segment,i)=>i?segment.slice(1):segment);
}
function rod(scene,name,a,b,radius,visible=false) {
  const r={name,a,b,radius,visible};
  scene.rods.push(r);
  return r;
}
function rope(s,name,radius,points) {
  s.ropes.push({name,radius,points,pins:[0,points.length-1]});
}
// A planar straight rod winds with the camera direction as one radial basis.
// At phase 0 the yarn emerges on the camera side; its two endpoints lie at distinct axial coordinates.
function helix(r,u0,u1,turns,rr,phase=0) {
  const dir=normal(sub(r.b,r.a)), side=normal([-dir[1],dir[0],0]);
  const radial=[-side[1]*dir[2], side[0]*dir[2],side[1]*dir[0]-side[0]*dir[1]];
  const clearance=r.radius+rr+0.35;
  const n=Math.max(Math.ceil(Math.abs(turns)*13),Math.ceil((length(sub(r.b,r.a))*Math.abs(u1-u0)+Math.abs(turns)*TAU*clearance)/3.65));
  return sample(n,t=>{
    const a=(TAU*turns*t+phase);
    return add(mix(r.a,r.b,u0+(u1-u0)*t),add(scale(side,clearance*Math.sin(a)),scale(radial,clearance*Math.cos(a))));
  });
}
const last = a=>a[a.length-1];
function span(A,c1,c2,B) { return cubic(last(A),c1,c2,B[0]); }
function pillHead(s,name,bottom,top) {
  const rr=2.45, radius=17;
  const axis=normal(sub(top,bottom)), total=length(sub(top,bottom));
  const a=add(bottom,scale(axis,radius+rr)), b=sub(top,scale(axis,radius+rr));
  const rodHead=rod(s,name+' winding former',a,b,radius,true);
  const stem=rod(s,name+' hidden neck',add(bottom,scale(axis,-9)),a,2.6,true);
  const tangent=[-axis[1],axis[0],0], z=[0,0,1], R=rodHead.radius+rr+.28;
  const pitch=rr*2.15, straight=length(sub(b,a));
  const tip=R-.85, span=straight+2*tip;
  const wraps=Math.max(1,Math.floor(span/pitch));
  const points=sample(wraps*28,t=>{
    const s=-tip+span*t;
    const endOffset=Math.max(0,-s,s-straight);
    const rad=Math.sqrt(Math.max(0,R*R-endOffset*endOffset));
    const theta=t*wraps*TAU+Math.PI/2;
    return add(add(a,scale(axis,s)), add(scale(tangent,rad*Math.cos(theta)),scale(z,rad*Math.sin(theta))));
  });
  rope(s,name,rr,points);
}
function eye(s,name,c,r,wireRadius) {
  const pts=sample(20,t=>[c[0]+r*Math.cos(t*TAU),c[1]+r*Math.sin(t*TAU),c[2]]);
  for(let i=1;i<pts.length;i++)rod(s,name,pts[i-1],pts[i],wireRadius,true);
}
function confrontation() {
  const s={rods:[],ropes:[]};
  pillHead(s,'sovereign match head',[390,484,0],[431,417,0]);
  pillHead(s,'elder match head',[887,627,0],[936,561,0]);
  const collar=rod(s,'collar bar',[339,504,0],[425,526,0],3.45,true);
  const side=rod(s,'outside jacket wire, upper hip bend',[192,706,0],[215,647,0],3.5,true);
  const hem=rod(s,'outside jacket wire, lower hip bend',[127,814,0],[169,739,0],3.5,true);
  const leftShoulder=rod(s,'outer shoulder loop',[222,524,0],[273,515,0],3.25,true);
  const rr=4.05;
  const A=helix(hem,.29,.61,2,rr);
  const B=helix(collar,.30,.62,-3,rr);
  const C=helix(side,.29,.66,-2,rr);
  const sash=join(A,span(A,[227,756,9],[336,679,10],B),B,span(B,[349,590,10],[275,647,10],C),C);
  rope(s,'hip to collar to side, one continuous mantle lashing',rr,sash);
  const strapA=helix(leftShoulder,.32,.60,1.65,2.9);
  const strapB=helix(collar,.03,.205,-2.05,2.9);
  rope(s,'shoulder strap',2.9,join(strapA,span(strapA,[273,487,9],[306,496,9],strapB),strapB));
  const cane=rod(s,'elder cane core',[1070,827,-1],[1084,1095,-1],3.0,true);
  rope(s,'cane binding',2.05,helix(cane,.026,.926,55,2.05));
  const stair=rod(s,'upper step nosing',[230,899,-11],[334,899,-11],2.5,true);
  const start=helix(stair,.24,.42,2.0,4.05);
  const finish=helix(cane,.938,.998,-1.75,4.05);
  eye(s,'first steel eyelet',[581,931,-9],8.7,1.6);
  eye(s,'second steel eyelet',[713,1016,-9],8.7,1.6);
  const e1a=[574,930,3], e1b=[587,934,-22], e2a=[707,1012,-22], e2b=[719,1020,3];
  rope(s,'stair guide tied to cane',4.05,join(start,
    cubic(last(start),[366,940,5],[483,941,7],e1a),cubic(e1a,[578,930,-3],[584,933,-15],e1b),
    cubic(e1b,[608,962,-23],[670,1010,-22],e2a),cubic(e2a,[710,1015,-18],[717,1019,-1],e2b),
    cubic(e2b,[840,1100,10],[985,1103,8],finish[0]),finish));
  return s;
}
function ringHead(s,name,center,axis,major,minor) {
  const side=[-axis[1],axis[0],0], z=[0,0,1], coreRadius=1.65, rr=1.55;
  function frame(t) {
    const pos=add(center,add(scale(axis,-major*Math.cos(t)),scale(side,minor*Math.sin(t))));
    const tangent=normal(add(scale(axis,major*Math.sin(t)),scale(side,minor*Math.cos(t))));
    return {pos,n:[-tangent[1],tangent[0],0]};
  }
  const samples=56;
  for(let i=0;i<samples;i++) {
    rod(s,name+' oval armature',frame(i*TAU/samples).pos,frame((i+1)*TAU/samples).pos,coreRadius,true);
  }
  // Parametrize the winding by arc length for constant turn spacing even at the narrow ends.
  const arc=[0], div=280, gap=14;
  const path=sample(div,t=>frame(t*TAU).pos);
  for(let i=1;i<=div;i++)arc.push(arc[i-1]+length(sub(path[i],path[i-1])));
  const total=arc[div], usable=total-gap, turns=Math.floor(usable/(rr*2.85));
  let seg=0;const points=sample(turns*11,t=>{
    const distance=gap*.5+t*usable;
    while(seg+1<div && arc[seg+1]<distance)seg++;
    const phi=TAU*((seg+(distance-arc[seg])/(arc[seg+1]-arc[seg]))/div);
    const {pos,n}=frame(phi); const theta=TAU*turns*t;
    return add(pos,add(scale(n,(coreRadius+rr+.20)*Math.sin(theta)),scale(z,(coreRadius+rr+.20)*Math.cos(theta))));
  });
  rope(s,name,rr,points);
}
function threshold() {
  const s={rods:[],ropes:[]};
  ringHead(s,'sender open oval match head',[436,567,0],normal([.57,-.82,0]),40.5,20.3);
  ringHead(s,'receiver open oval match head',[1029,465,0],normal([.55,-.835,0]),40,21.6);
  rod(s,'receiver neck connector',[1004,518,0],[1007,500,0],2.8,true);
  const neck=rod(s,'left collar stem',[402,622,0],[413,597,0],3,true);
  const hem=rod(s,'left hem outer end',[181,983,0],[253,967,0],3,true);
  const hemInner=rod(s,'left hem inner end',[325,938,0],[381,925,0],3,true);
  const belt=rod(s,'sender at hand and lapel junction',[390,725,0],[407,746,0],2.1,true);
  const rr=3.4;
  const A=helix(hem,.42,.63,1.8,rr), B=helix(neck,.24,.85,-2.15,rr), C=helix(hemInner,.35,.65,2,rr);
  // Two concave garment paths leave the neck in different directions; one falls through the lapel.
  rope(s,'sender lapel to two hem fixings',rr,join(A,span(A,[261,914,7],[389,802,10],B),
    B,span(B,[403,701,12],[373,839,9],C),C));
  const bottom=rod(s,'recoiling actor leg and hem junction',[698,1076,0],[725,1018,0],3,true);
  const elbow=rod(s,'recoiling actor tucked coat corner',[957,546,0],[963,595,0],2.75,true);
  const stitched=rod(s,'recoiling actor waist brace',[949,674,0],[973,637,0],2.8,true);
  const S=helix(bottom,.35,.60,-1.65,3.55), T=helix(stitched,.31,.67,1.95,3.55);
  const U=helix(elbow,.55,.82,-1.6,3.55);
  rope(s,'receiver shaped seam from hem to elbow',3.55,join(S,span(S,[769,887,9],[848,733,9],T),T,
    span(T,[973,636,8],[977,605,9],U),U));
  // Make the letter a lightly tensioned envelope on a wire former. Final knot sits in the holding hand.
  const envelope=[[630,658,-3],[726,632,-3],[742,693,-3],[641,715,-3]];
  for(let i=0;i<4;i++)rod(s,'envelope former',envelope[i],envelope[(i+1)%4],1.25,true);
  const e=envelope.map(p=>add(p,[0,0,4.25]));
  const grasp=rod(s,'fingers at lower left corner of envelope',[636,701,9],[645,711,9],2.5);
  const ER=2.75, start=[637,701,1.7];
  rope(s,'sewn envelope border',ER,join(cubic(start,[635,689,2],[633,670,2],e[0]),
    cubic(e[0],[663,649,1],[694,640,1],e[1]),cubic(e[1],[731,650,1],[738,675,1],e[2]),
    cubic(e[2],[707,702,1],[674,708,1],e[3]),cubic(e[3],[640,712,1],[639,709,2],[638,707,2])));
  const flapL=rod(s,'flap lacing post at upper left',envelope[0],add(envelope[0],[18,-5,0]),1.25);
  const flapR=rod(s,'flap lacing post at upper right',add(envelope[1],[-18,5,0]),envelope[1],1.25);
  const L=helix(flapL,.39,.70,1.2,1.65,Math.PI),R=helix(flapR,.25,.62,1.45,1.65,Math.PI);
  const fold=[689,679,5];
  rope(s,'folded flap lacing',1.65,join(L,cubic(last(L),[651,667,1],[673,673,5],fold),cubic(fold,[704,666,5],[711,648,0],R[0]),R));
  const jamb=rod(s,'front jamb vertical core',[1174,32,-15],[1175,1134,-15],3,true);
  const lintel=rod(s,'lintel short binding post',[736,153,-15],[797,136,-15],2.8,true);
  const sill=rod(s,'threshold post under left foot',[453,1090,-15],[512,1097,-15],2.55,true);
  // Enter the upper wrap tangentially; reversing here would fold back over the incoming yarn.
  const lint=helix(lintel,.28,.62,2.1,3.75), upper=helix(jamb,.009,.022,-1.7,3.75);
  const lower=helix(jamb,.976,.994,2.15,3.75), end=helix(sill,.35,.63,-1.95,3.75);
  rope(s,'threshold tension cord, anchored at lintel and sill',3.75,join(lint,span(lint,[920,101,-7],[1094,58,-7],upper),upper,
    span(upper,[1174,368,-7],[1175,828,-7],lower),lower,
    span(lower,[1052,1140,-7],[632,1110,-7],end),end));
  rod(s,'receiver fingers on the jamb',[1184,509,0],[1192,488,0],2.1);
  return s;
}
exports.scenes={hero:confrontation(),threshold:threshold()};
