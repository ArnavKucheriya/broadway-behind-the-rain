const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),scale=(a,s)=>a.map(v=>v*s),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],norm=a=>scale(a,1/(Math.hypot(...a)||1));
const CAMERA_FOCAL = 1.85;
const color=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);
function shader(gl,type,source){let s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;}
export class StageRenderer{
constructor(canvas,onHover,onSelect){this.gl=canvas.getContext('webgl',{antialias:true,alpha:false,preserveDrawingBuffer:true});if(!this.gl)throw Error('WebGL unavailable');let gl=this.gl;const vs=`attribute vec3 aPos;attribute vec3 aNormal;attribute vec3 aColor;uniform vec3 uEye,uRight,uUp,uForward,uOffset;uniform float uAspect,uDistance,uProjection;varying vec3 vNormal,vColor;void main(){vec3 p=aPos+uOffset-uEye;float z=dot(p,uForward);float x=dot(p,uRight),y=dot(p,uUp);float w=mix(z,uDistance,uProjection);float depth=mix(z*1.004008-0.400802,uDistance*(z-50.1)/49.9,uProjection);gl_Position=vec4(x/uAspect*1.85,y*1.85,depth,w);vNormal=aNormal;vColor=aColor;}`;const fs=`precision mediump float;varying vec3 vNormal,vColor;uniform float uAlpha,uPick,uLit,uHighlight;uniform vec3 uId;void main(){if(uPick>0.5){gl_FragColor=vec4(uId,1.0);return;}float light=0.64+0.36*max(0.0,dot(normalize(vNormal),normalize(vec3(-0.55,1.0,0.8))));light=mix(0.87,light,uLit);vec3 c=vColor*light;c=mix(c,vec3(0.41,0.91,1.0),uHighlight*0.55);gl_FragColor=vec4(c,uAlpha);}`;this.program=gl.createProgram();gl.attachShader(this.program,shader(gl,gl.VERTEX_SHADER,vs));gl.attachShader(this.program,shader(gl,gl.FRAGMENT_SHADER,fs));gl.linkProgram(this.program);if(!gl.getProgramParameter(this.program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(this.program));gl.useProgram(this.program);this.attr={};for(let n of ['aPos','aNormal','aColor'])this.attr[n]=gl.getAttribLocation(this.program,n);this.u={};for(let n of ['uEye','uRight','uUp','uForward','uOffset','uAspect','uDistance','uProjection','uAlpha','uPick','uLit','uHighlight','uId'])this.u[n]=gl.getUniformLocation(this.program,n);this.initializeScene(canvas,onHover,onSelect);this.dyn=gl.createBuffer();this.compile();gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);this.fbo=gl.createFramebuffer();this.tex=gl.createTexture();this.depth=gl.createRenderbuffer();this.bindInput();}
 initializeScene(canvas, onHover, onSelect) {
   this.canvas = canvas;
   this.groups = new Map();
   this.meshes = [];
   this.view = 'stage';
   this.yaw = .12;
   this.pitch = .13;
   this.distance = 15;
   this.target = [0, 3, 0];
   this.projection = 0;
   this.framing = {name: 'front'};
   this.reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
   this.selected = -1;
   this.hover = -1;
   this.exploded = false;
   this.flowpaths = true;
   this.lighting = true;
   this.state = null;
   this.onHover = onHover;
   this.onSelect = onSelect;
   this.build();
   for (const group of this.groups.values()) {
     const min = [Infinity, Infinity, Infinity];
     const max = [-Infinity, -Infinity, -Infinity];
     for (let i = 0; i < group.vertices.length; i += 9) {
       for (let axis = 0; axis < 3; axis++) {
         min[axis] = Math.min(min[axis], group.vertices[i + axis]);
         max[axis] = Math.max(max[axis], group.vertices[i + axis]);
       }
     }
     group.corners = [];
     for (const x of [min[0], max[0]]) {
       for (const y of [min[1], max[1]]) {
         for (const z of [min[2], max[2]]) group.corners.push([x, y, z]);
       }
     }
   }
 }
 group(id,layer,mode='all',alpha=1){const key=[id,layer,mode,alpha].join(':');if(!this.groups.has(key))this.groups.set(key,{id,layer,mode,alpha,vertices:[]});return this.groups.get(key);}
 tri(g,a,b,c,n,col){for(const p of [a,b,c])g.vertices.push(...p,...n,...col);}
 quad(g,a,b,c,d,col){const n=norm(cross(sub(b,a),sub(c,a)));this.tri(g,a,b,c,n,col);this.tri(g,a,c,d,n,col);}
 box(x,y,z,w,h,d,hex,id=-1,layer='base',mode='all',alpha=1){const g=this.group(id,layer,mode,alpha),c=color(hex),a=x-w/2,b=x+w/2,l=y-h/2,t=y+h/2,f=z+d/2,k=z-d/2;const p=[[a,l,k],[b,l,k],[b,t,k],[a,t,k],[a,l,f],[b,l,f],[b,t,f],[a,t,f]];for(const q of [[4,5,6,7],[1,0,3,2],[0,4,7,3],[5,1,2,6],[7,6,2,3],[0,1,5,4]])this.quad(g,...q.map(i=>p[i]),c);}
 tube(a,b,r,hex,id=-1,layer='base',mode='all',segments=12){const g=this.group(id,layer,mode),c=color(hex),v=norm(sub(b,a)),ref=Math.abs(v[1])>.9?[1,0,0]:[0,1,0],u=norm(cross(v,ref)),w=cross(v,u);for(let i=0;i<segments;i++){const theta=i*2*Math.PI/segments,phi=(i+1)*2*Math.PI/segments;const rad=t=>add(scale(u,r*Math.cos(t)),scale(w,r*Math.sin(t)));const p=rad(theta),q=rad(phi);this.quad(g,add(a,p),add(a,q),add(b,q),add(b,p),c);this.tri(g,a,add(a,q),add(a,p),scale(v,-1),c);this.tri(g,b,add(b,p),add(b,q),v,c);}}
 cone(a,b,r1,r2,hex,id=-1,layer='scenery',mode='all',segments=16){const g=this.group(id,layer,mode),c=color(hex),v=norm(sub(b,a)),u=norm(cross(v,Math.abs(v[1])>.9?[1,0,0]:[0,1,0])),w=cross(v,u);for(let i=0;i<segments;i++){const p=i*Math.PI*2/segments,q=(i+1)*Math.PI*2/segments;const off=(t,r)=>add(scale(u,r*Math.cos(t)),scale(w,r*Math.sin(t)));this.quad(g,add(a,off(p,r1)),add(a,off(q,r1)),add(b,off(q,r2)),add(b,off(p,r2)),c);}}
 pipe(points,r,hex,id,layer='plant',mode='tech'){for(let i=1;i<points.length;i++)this.tube(points[i-1],points[i],r,hex,id,layer,mode);}
 build(){let B=this.box.bind(this),T=this.tube.bind(this),P=this.pipe.bind(this); // conceptual stage 12 x 8 units
 // grid and stage structure
 B(0,-1.15,0,17,.2,13,'#243340',-1,'grid');for(let i=-8;i<=8;i++)B(i,-1.03,0,.018,.012,13,'#3b4c59',-1,'grid');for(let i=-6;i<=6;i++)B(0,-1.03,i,17,.012,.018,'#3b4c59',-1,'grid');
 B(0,-.83,0,12.5,.3,8.6,'#3c4b56');for(let x of [-5.9,-2,2,5.9])for(let z of [-3.9,0,3.9])B(x,.15,z,.20,1.75,.20,'#71828d',-1,'structure');for(let z of [-3.9,0,3.9])B(0,.75,z,12.3,.25,.19,'#5b6b77',-1,'structure');for(let x of [-5.9,5.9])B(x,.75,0,.18,.25,8.1,'#5b6b77',-1,'structure');
 B(0,.99,0,11.8,.20,7.8,'#275e72',3,'tray','tech');for(let x of [-5.85,5.85])B(x,1.16,0,.16,.32,7.8,'#4498b4',3,'tray','tech');for(let z of [-3.85,3.85])B(0,1.16,z,11.8,.32,.15,'#4498b4',3,'tray','tech');
 B(0,1.39,0,12.2,.35,8.1,'#404e5c',1,'deck','all'); // pavement
 for(let ix=0;ix<12;ix++)for(let iz=0;iz<7;iz++){let x=-5.4+ix*.98,z=-3.1+iz*1.02;B(x,1.58,z,.95,.035,.98,['#54636a','#4b5960','#58676c','#48575e'][(ix*7+iz*3)%4],1,'deck','all');}
 for(let x of [-5.5,5.5]){B(x,1.60,0,.45,.055,7.65,'#283b47',2,'deck','all');for(let z=-3.6;z<=3.6;z+=.23)B(x,1.65,z,.43,.038,.08,'#788a92',2,'deck','all');}B(0,1.64,-3.65,10.5,.16,.5,'#8b8c80',1,'deck');
 // fascia only audience, hides backstage equipment
 B(0,.27,4.08,12.3,1.93,.18,'#242e39',-1,'base','audience');B(-6.12,.27,0,.18,1.93,8.1,'#28343d',-1,'base','audience');B(6.12,.27,0,.18,1.93,8.1,'#28343d',-1,'base','audience');
 // reservoir, pump, filter, heat unit, backup sump (front service bay)
 B(-3.8,-.05,2.65,3.0,1.18,2.25,'#2c5669',4,'plant','tech');B(-3.8,.55,2.65,3.12,.14,2.38,'#6c9aa8',4,'plant','tech');B(-3.8,-.05,3.80,2.6,.93,.055,'#122d43',4,'plant','tech');
 B(-.95,-.66,2.8,1.48,.18,1.35,'#71808a',5,'plant','tech');T([-1.45,-.19,2.8],[-.65,-.19,2.8],.42,'#228ea6',5,'plant','tech');T([-.65,-.19,2.8],[-.22,-.19,2.8],.29,'#94aab2',5,'plant','tech');for(let x of [-1.4,-1.2,-1,-.8])T([x,-.19,2.8],[x+.06,-.19,2.8],.46,'#3aafc4',5,'plant','tech');
 for(let x of [.65,1.65]){T([x,-.69,2.8],[x,.35,2.8],.36,'#69838c',6,'plant','tech');T([x,.35,2.8],[x,.48,2.8],.42,'#4ec1cf',6,'plant','tech');B(x,-.55,2.8,.9,.12,.9,'#526c78',6,'plant','tech');}B(3.2,-.11,2.8,1.65,1.2,1.25,'#b18a51',7,'plant','tech');B(3.2,-.02,3.45,1.3,.91,.06,'#665636',7,'plant','tech');for(let i=0;i<6;i++)B(2.7+i*.2,-.02,3.49,.05,.72,.06,'#d4b276',7,'plant','tech');
 B(4.2,-.66,-2.65,2.55,.18,2.0,'#607e8d',9,'plant','tech');for(let x of [3.0,5.4])B(x,-.22,-2.65,.14,.85,2,'#926944',9,'plant','tech');for(let z of [-3.6,-1.7])B(4.2,-.22,z,2.5,.85,.14,'#926944',9,'plant','tech');
 B(5.43,1.78,2.8,.27,.3,.25,'#dfab55',8,'deck');B(5.43,1.96,2.8,.17,.08,.17,'#f0cf7b',8,'deck');B(6.7,.2,-2.4,.68,1.85,.7,'#485e72',10,'plant','tech');B(6.7,.45,-2.02,.52,.64,.08,'#142c3b',10,'plant','tech');for(let i=0;i<3;i++)B(6.54+i*.16,.22,-1.97,.10,.11,.05,['#73d7b2','#e1b264','#da7066'][i],10,'plant','tech');
 this.returnPath=[[-5.5,1.25,2.4],[-5.5,.05,2.4],[-5.2,.05,2.4]];this.supplyPath=[[-2.3,-.19,2.8],[-1.85,-.19,2.8],[-.1,-.19,2.8],[.65,-.19,2.8],[1.65,-.19,2.8],[2.35,-.19,2.8],[4.3,-.19,2.8],[5.75,-.19,2.8],[5.75,-.19,-3.65],[5.75,6.8,-3.65],[0,6.8,-3.65],[0,6.8,0]];P(this.returnPath,.12,'#449db5',2);P([[5.5,1.28,2],[5.5,.22,2],[5.5,.22,1],[-4.8,.22,1],[-4.8,.22,1.6]],.105,'#3e8299',2);P(this.supplyPath,.10,'#3c9ab6',5);P([[5.5,1.1,-2.6],[5.5,.35,-2.6],[4.6,.35,-2.6]],.11,'#c69a57',9);
 // scenery facades
 for(const [x,w,h,wall,trim] of [[-3.95,3.7,3.7,'#68584e','#a18c6c'],[0,3.8,4.4,'#5d6570','#949b9e'],[4.02,3.8,3.4,'#785a4d','#b49a73']]){let z=-3.32;B(x,1.67+h/2,z,w,h,.47,wall,-1,'scenery');B(x,1.67+h,z,w+.25,.22,.63,trim,-1,'scenery');B(x,2.45,z+.27,w-.28,1.52,.09,'#343d43',-1,'scenery');for(let j=0;j<3;j++){let xx=x+(j-1)*w/3;B(xx,2.45,z+.35,.78,1.35,.07,'#c5a76c',-1,'scenery');B(xx,2.45,z+.40,.67,1.22,.04,'#705c43',-1,'scenery');B(xx,2.65,z+.43,.025,.9,.03,'#c5a76c',-1,'scenery');B(xx,2.65,z+.43,.66,.025,.03,'#c5a76c',-1,'scenery');}for(let row=0;row<Math.floor((h-2.0)/1.05);row++)for(let j=0;j<3;j++){let xx=x+(j-1)*w/3,yy=3.65+row*1.02;B(xx,yy,z+.27,.82,.8,.07,trim,-1,'scenery');B(xx,yy,z+.33,.67,.64,.05,'#bd9c62',-1,'scenery');B(xx,yy,z+.38,.035,.64,.025,'#6d6255',-1,'scenery');B(xx,yy,z+.38,.67,.035,.025,'#6d6255',-1,'scenery');}B(x,3.24,z+.29,w-.10,.16,.10,trim,-1,'scenery');}
 // shop awnings and marquee
 for(let i=0;i<12;i++)B(-5.65+i*.30,3.25,-2.82,.29,.12,.85,i%2?'#c5b18b':'#6a3e43',-1,'scenery');B(0,3.17,-2.62,3.55,.45,1.15,'#8a5142',-1,'scenery');B(0,3.18,-1.99,3.40,.29,.09,'#d1af6a',-1,'scenery');for(let i=0;i<15;i++)B(-1.55+i*.22,3.01,-1.91,.065,.065,.07,'#ffe7a3',-1,'scenery');
 // lamps
 for(let x of [-4.4,4.55]){T([x,1.63,1.15],[x,4.0,1.15],.065,'#424e50',11,'scenery');T([x,1.65,1.15],[x,1.95,1.15],.16,'#4f5c5e',11,'scenery');T([x,4.0,1.15],[x,4.13,1.15],.15,'#4f5c5e',11,'scenery');B(x,4.35,1.15,.31,.38,.31,'#f7d791',11,'scenery');this.cone([x,4.54,1.15],[x,4.75,1.15],.27,.035,'#5e6460',11,'scenery');}
 // performer silhouette and umbrella
 T([.1,1.65,1.4],[.16,2.26,1.38],.105,'#2d333d',-1,'scenery');T([.48,1.65,1.25],[.28,2.26,1.38],.105,'#2d333d',-1,'scenery');B(.23,2.56,1.37,.43,.63,.28,'#384858',-1,'scenery');T([.23,2.89,1.37],[.23,3.13,1.37],.14,'#c9a68d',-1,'scenery');B(.23,3.13,1.37,.46,.07,.43,'#3b4149',-1,'scenery');B(.23,3.23,1.37,.32,.18,.30,'#4d535a',-1,'scenery');T([.38,2.73,1.37],[.65,2.91,1.37],.075,'#384858',-1,'scenery');T([.65,2.91,1.37],[.65,3.79,1.37],.024,'#b0b6b4',-1,'scenery');this.cone([.65,3.53,1.37],[.65,3.94,1.37],1.01,.04,'#a7494d',-1,'scenery','all',24);
 // proscenium and overhead truss
 for(let x of [-6.4,6.4]){B(x,4.0,-3.95,.28,5.15,.28,'#64717b',-1,'rig');B(x,4.0,3.95,.28,5.15,.28,'#64717b',-1,'rig');}for(let z of [-3.95,3.95]){B(0,6.6,z,13.05,.22,.25,'#7c8992',-1,'rig');B(0,7.0,z,13.05,.14,.15,'#566a79',-1,'rig');for(let i=0;i<12;i++)T([-6+i,6.6,z],[-5+i,7,z],.045,'#6b7c86',-1,'rig');}for(let x of [-6.4,6.4])B(x,6.72,0,.21,.22,8.2,'#6d7c87',-1,'rig');
 for(let z of [-2.6,-.6,1.4,3.0]){T([-5.2,6.44,z],[5.2,6.44,z],.085,'#3298b9',0,'rig');for(let x=-5;x<=5;x+=1)T([x,6.43,z],[x,6.27,z],.075,'#a4c4cc',0,'rig');}T([0,6.44,-3.7],[0,6.44,3.0],.10,'#4fabc5',0,'rig');for(let x of [-4,-1.5,1.5,4]){B(x,6.45,3.87,.45,.3,.4,'#4d5b69',11,'rig');B(x,6.29,3.83,.31,.08,.28,'#bce1ed',11,'rig');}
 }
 compile(){let gl=this.gl;for(let g of this.groups.values()){g.buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,g.buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(g.vertices),gl.STATIC_DRAW);g.count=g.vertices.length/9;delete g.vertices;this.meshes.push(g);}}
 offset(layer){if(!this.exploded)return [0,0,0];return [0,({plant:-.5,structure:0,tray:.7,deck:1.65,scenery:2.5,rig:3.5,base:-.5,grid:-.5}[layer]||0),0];}
 visible(g){return !(g.mode==='tech'&&this.view==='stage'||g.mode==='audience'&&this.view!=='stage'||this.view!=='stage'&&!this.exploded&&g.layer==='scenery'&&g.id!==11||this.view!=='stage'&&this.exploded===false&&g.id===1&&g.layer==='deck');}
 resize(){let c=this.canvas,gl=this.gl,dpr=Math.min(devicePixelRatio||1,1.5),w=Math.max(1,Math.round(c.clientWidth*dpr)),h=Math.max(1,Math.round(c.clientHeight*dpr));if(c.width!==w||c.height!==h||!this.fbReady){c.width=w;c.height=h;gl.bindTexture(gl.TEXTURE_2D,this.tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);gl.bindRenderbuffer(gl.RENDERBUFFER,this.depth);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,w,h);gl.bindFramebuffer(gl.FRAMEBUFFER,this.fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,this.tex,0);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,this.depth);this.fbReady=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;gl.bindFramebuffer(gl.FRAMEBUFFER,null);}}
 setup(pick){let gl=this.gl,{eye,forward,right,up}=this.camera();gl.bindFramebuffer(gl.FRAMEBUFFER,pick?this.fbo:null);gl.viewport(0,0,this.canvas.width,this.canvas.height);gl.clearColor(...(pick?[0,0,0]:this.lighting?[.065,.105,.15]:[.16,.20,.24]),1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(this.program);for(let [k,v] of Object.entries({uEye:eye,uForward:forward,uRight:right,uUp:up}))gl.uniform3fv(this.u[k],v);gl.uniform1f(this.u.uAspect,this.canvas.width/this.canvas.height);gl.uniform1f(this.u.uDistance,this.distance);gl.uniform1f(this.u.uProjection,this.projection);gl.uniform1f(this.u.uPick,pick?1:0);gl.uniform1f(this.u.uLit,this.lighting?1:0);gl.disable(gl.BLEND);gl.depthMask(true);}
 bindBuffer(buffer){let gl=this.gl;gl.bindBuffer(gl.ARRAY_BUFFER,buffer);for(let [i,n] of ['aPos','aNormal','aColor'].entries()){gl.enableVertexAttribArray(this.attr[n]);gl.vertexAttribPointer(this.attr[n],3,gl.FLOAT,false,36,i*12);}}
 draw(g,pick){let gl=this.gl;this.bindBuffer(g.buffer);gl.uniform3fv(this.u.uOffset,this.offset(g.layer));gl.uniform1f(this.u.uAlpha,g.alpha);gl.uniform1f(this.u.uHighlight,!pick&&g.id>=0?(g.id===this.selected?1:g.id===this.hover?.66:0):0);gl.uniform3f(this.u.uId,(g.id+1)/255,0,0);gl.drawArrays(gl.TRIANGLES,0,g.count);}
 dynamic(vertices,mode,alpha=1,offset=[0,0,0]){let gl=this.gl;if(!vertices.length)return;gl.bindBuffer(gl.ARRAY_BUFFER,this.dyn);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.DYNAMIC_DRAW);this.bindBuffer(this.dyn);gl.uniform3fv(this.u.uOffset,offset);gl.uniform1f(this.u.uAlpha,alpha);gl.uniform1f(this.u.uHighlight,0);gl.drawArrays(mode,0,vertices.length/9);}
 water(t){let gl=this.gl,s=this.state;if(!s)return;gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);const vert=(arr,p,c)=>arr.push(...p,0,1,0,...c);let rain=[],water=[],flow=[];const active=s.running?s.intensity:0;const rigOffset=this.offset('rig')[1],deckOffset=this.offset('deck')[1];if(active>0){for(let i=0;i<Math.floor(active*9);i++){let x=Math.sin(i*78.233)*.5+.5,z=Math.sin(i*39.17+2.4)*.5+.5,phase=(t*(.68+(i%7)*.035)+((i*0.6180339)%1))%1;let yy=6.26+rigOffset-phase*(4.6+rigOffset-deckOffset);let xx=-5.1+x*10.2,zz=-2.6+z*5.7;vert(rain,[xx,yy,zz],[.58,.84,1]);vert(rain,[xx-.025,Math.max(1.67+deckOffset,yy-.26),zz],[.36,.64,.85]);}this.dynamic(rain,gl.LINES,this.lighting?.72:.36);}
 if((s.water>0||s.running)&&(this.view==='stage'||s.water>0)){let y=1.67+deckOffset+Math.min(.12,s.water/500),c=[.27,.57,.72];for(let i=0;i<8;i++){let x=-4.8+i*1.2,z=1.5*Math.sin(i*1.8);let r=.45+Math.min(.45,s.water/80);for(let j=0;j<18;j++){let a=j*Math.PI*2/18,b=(j+1)*Math.PI*2/18;vert(water,[x,y,z],c);vert(water,[x+r*Math.cos(a),y,z+.45*r*Math.sin(a)],c);vert(water,[x+r*Math.cos(b),y,z+.45*r*Math.sin(b)],c);}}this.dynamic(water,gl.TRIANGLES,.45);}
 if(this.view!=='stage'){let h=.85*s.tank/2000,base=-.5,top=base+h,c=[.24,.77,.91],z=3.84;let pts=[[-5.1,base,z],[-2.5,base,z],[-2.5,top,z],[-5.1,top,z]];water=[];for(let i of [0,1,2,0,2,3])vert(water,pts[i],c);this.dynamic(water,gl.TRIANGLES,.85,this.offset('plant'));if(this.flowpaths){for(let [path,rate,trace] of [[this.supplyPath,s.flow,[.36,.88,1]],[this.returnPath,s.returned,[.40,1,.65]]])if(rate>0){for(let j=1;j<path.length;j++){let a=path[j-1],b=path[j],len=Math.hypot(...sub(b,a));for(let i=0;i<Math.max(1,Math.floor(len*3));i++){let u=(i/Math.max(1,Math.floor(len*3))+t*.45)%1;let p=add(a,scale(sub(b,a),u));let q=add(a,scale(sub(b,a),Math.min(1,u+.045)));vert(flow,p,trace);vert(flow,q,trace);}}}gl.disable(gl.DEPTH_TEST);this.dynamic(flow,gl.LINES,1,this.offset('plant'));gl.enable(gl.DEPTH_TEST);}}
 gl.depthMask(true);gl.disable(gl.BLEND);}
 render(t,now){if(this.canvas.clientWidth<1||this.canvas.clientHeight<1)return;this.updateCamera(now);this.resize();this.setup(false);for(let g of this.meshes)if(this.visible(g))this.draw(g,false);this.water(t);}
 pick(e){if(!this.fbReady)return -1;let gl=this.gl;this.setup(true);for(let g of this.meshes)if(this.visible(g))this.draw(g,true);let r=this.canvas.getBoundingClientRect(),p=new Uint8Array(4);gl.readPixels(Math.min(this.canvas.width-1,Math.max(0,Math.floor((e.clientX-r.left)*this.canvas.width/r.width))),Math.min(this.canvas.height-1,Math.max(0,Math.floor((r.bottom-e.clientY)*this.canvas.height/r.height))),1,1,gl.RGBA,gl.UNSIGNED_BYTE,p);gl.bindFramebuffer(gl.FRAMEBUFFER,null);return p[0]-1;}
 cameraBasis(yaw, pitch) {
   const forward = [-Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)];
   const right = [Math.cos(yaw), 0, -Math.sin(yaw)];
   return {forward, right, up: cross(right, forward)};
 }
 camera() {
   const basis = this.cameraBasis(this.yaw, this.pitch);
   return {...basis, eye: sub(this.target, scale(basis.forward, this.distance))};
 }
 framedCamera({name, component}, width, height) {
   const yaw = name === 'top' ? 0 : name === 'front' ? .12 : .45;
   const pitch = name === 'top' ? Math.PI / 2 : name === 'front' ? .13
     : this.exploded ? .24 : this.view === 'stage' ? .27 : .16;
   const projection = name === 'top' ? 1 : 0;
   const {right, up, forward} = this.cameraBasis(yaw, pitch);
   const aspect = width / height;
   if (component) {
     const {id, position} = component;
     const layer = this.meshes.find(group => group.id === id && this.visible(group))?.layer;
     const target = add(position, this.offset(layer));
     const distances = [11, 10, 9, 10, 7, 5.5, 6, 5.5, 5, 6, 6, 8];
     return {yaw, pitch, target, projection, distance: distances[id] * Math.max(1, 1.05 / aspect)};
   }

   // Keep the stage clear of the camera toolbar and labels. The surrounding grid is decorative.
   const points = this.meshes.filter(group => group.layer !== 'grid' && this.visible(group))
     .flatMap(group => group.corners.map(point => add(point, this.offset(group.layer))));
   const depths = points.map(point => dot(point, forward));
   const nearest = Math.min(...depths);
   const centerDepth = (nearest + Math.max(...depths)) / 2;
   const widthPerUnit = .9 * aspect / CAMERA_FOCAL;
   const heightPerUnit = Math.max(.6, Math.min(.9, 1 - 78 / height)) / CAMERA_FOCAL;
   // Each corner limits where the camera can aim. The intervals grow with distance.
   let left = -Infinity, rightEdge = Infinity, bottom = -Infinity, top = Infinity;
   for (const [index, point] of points.entries()) {
     const depth = projection ? 0 : depths[index] - centerDepth;
     const x = dot(point, right);
     const y = dot(point, up);
     left = Math.max(left, x - widthPerUnit * depth);
     rightEdge = Math.min(rightEdge, x + widthPerUnit * depth);
     bottom = Math.max(bottom, y - heightPerUnit * depth);
     top = Math.min(top, y + heightPerUnit * depth);
   }
   const distance = Math.max(.5 - nearest + centerDepth,
     (left - rightEdge) / (2 * widthPerUnit), (bottom - top) / (2 * heightPerUnit));
   const target = add(scale(forward, centerDepth), add(
     scale(right, (left + rightEdge) / 2),
     scale(up, (bottom + top) / 2)
   ));
   return {yaw, pitch, target, projection, distance};
 }
 transitionCamera(goal, now, animate) {
   if (!animate || this.reducedMotion.matches) {
     Object.assign(this, goal);
     this.cameraMotion = null;
     return;
   }
   const {yaw, pitch, distance, projection, target} = this;
   const turn = goal.yaw - yaw;
   goal.yaw = yaw + Math.atan2(Math.sin(turn), Math.cos(turn));
   this.cameraMotion = {from: {yaw, pitch, distance, projection, target}, goal, now};
 }
 updateCamera(now) {
   const {clientWidth: width, clientHeight: height} = this.canvas;
   if (width !== this.cameraSize?.width || height !== this.cameraSize?.height) {
     const animate = Boolean(this.cameraSize);
     this.cameraSize = {width, height};
     if (this.framing) this.transitionCamera(this.framedCamera(this.framing, width, height), now, animate);
   }
   if (!this.cameraMotion) return;
   const {from, goal, now: start} = this.cameraMotion;
   const progress = Math.min(1, Math.max(0, (now - start) / 430));
   const blend = progress * progress * (3 - 2 * progress);
   for (const field of ['yaw', 'pitch', 'distance', 'projection']) {
     this[field] = from[field] + (goal[field] - from[field]) * blend;
   }
   this.target = add(from.target, scale(sub(goal.target, from.target), blend));
   if (progress === 1) this.cameraMotion = null;
 }
 setFraming(framing) {
   this.framing = framing;
   const {clientWidth: width, clientHeight: height} = this.canvas;
   if (width && height) {
     this.transitionCamera(this.framedCamera(framing, width, height), performance.now(), Boolean(this.cameraSize));
   }
 }
 preset(name) { this.setFraming({name}); }
 focus(id, position) { this.setFraming({name: 'iso', component: {id, position}}); }
 manualCamera() {
   this.cameraMotion = null;
   this.framing = null;
 }
 zoom(factor) {
   this.manualCamera();
   this.distance = Math.max(3, Math.min(100, this.distance * factor));
 }
 bindInput() {
   const canvas = this.canvas;
   let drag;
   canvas.addEventListener('pointerdown', event => {
     drag = {x: event.clientX, y: event.clientY, startX: event.clientX, startY: event.clientY,
       pan: event.shiftKey || event.button === 2, pointer: event.pointerId};
     canvas.setPointerCapture(event.pointerId);
     this.hover = -1;
     this.onHover(-1, event);
   });
   canvas.addEventListener('pointermove', event => {
     if (drag?.pointer === event.pointerId) {
       const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
       if (Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < 4 && !drag.moved) return;
       drag.moved = true;
       this.manualCamera();
       if (drag.pan) {
         const {right, up} = this.camera();
         const units = 2 * this.distance / (CAMERA_FOCAL * canvas.clientHeight);
         this.target = add(this.target, add(scale(right, -dx * units), scale(up, dy * units)));
       } else {
         this.projection = 0;
         this.yaw -= dx * .008;
         this.pitch = Math.max(-.12, Math.min(1.48, this.pitch + dy * .008));
       }
       drag.x = event.clientX;
       drag.y = event.clientY;
     } else if (!drag) {
       this.hover = this.pick(event);
       this.onHover(this.hover, event);
     }
   });
   canvas.addEventListener('pointerup', event => {
     if (drag?.pointer !== event.pointerId) return;
     if (!drag.moved && !drag.pan) {
       const id = this.pick(event);
       if (id >= 0) this.onSelect(id);
     }
     drag = null;
   });
   canvas.addEventListener('lostpointercapture', () => { drag = null; });
   canvas.addEventListener('pointerleave', event => {
     this.hover = -1;
     this.onHover(-1, event);
   });
   canvas.addEventListener('wheel', event => {
     event.preventDefault();
     this.zoom(Math.exp(event.deltaY * .001));
   }, {passive: false});
   canvas.addEventListener('contextmenu', event => event.preventDefault());
   canvas.addEventListener('keydown', event => {
     const key = event.key;
     if (['+', '=', '-'].includes(key)) {
       event.preventDefault();
       this.zoom(key === '-' ? 1.1 : .9);
     } else if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(key)) {
       event.preventDefault();
       this.manualCamera();
       this.projection = 0;
       if (key === 'ArrowLeft') this.yaw += .12;
       if (key === 'ArrowRight') this.yaw -= .12;
       if (key === 'ArrowUp') this.pitch = Math.min(1.48, this.pitch + .1);
       if (key === 'ArrowDown') this.pitch = Math.max(-.12, this.pitch - .1);
     }
   });
 }
}
// Software projection fallback: the same 3D geometry, camera and hit testing, without WebGL.
export class SoftwareRenderer extends StageRenderer {
 constructor(canvas,onHover,onSelect){/* constructor returns a fully initialized object without calling the WebGL parent */
 const self=Object.create(SoftwareRenderer.prototype);self.ctx=canvas.getContext('2d',{alpha:false});if(!self.ctx)throw Error('Canvas unavailable');self.initializeScene(canvas,onHover,onSelect);for(let g of self.groups.values()){g.faces=[];let vs=g.vertices;for(let i=0;i<vs.length;i+=27){let a=vs.slice(i,i+3),b=vs.slice(i+9,i+12),c=vs.slice(i+18,i+21),n=vs.slice(i+3,i+6),col=vs.slice(i+6,i+9);g.faces.push({a,b,c,n,col});}delete g.vertices;self.meshes.push(g);}self.bindInput();return self;}
 render(t,now){let c=this.canvas,ctx=this.ctx,w=c.clientWidth,h=c.clientHeight;if(w<1||h<1)return;this.updateCamera(now);let dpr=Math.min(devicePixelRatio||1,1.5);if(c.width!==Math.round(w*dpr)||c.height!==Math.round(h*dpr)){c.width=Math.round(w*dpr);c.height=Math.round(h*dpr);}ctx.setTransform(dpr,0,0,dpr,0,0);let grad=ctx.createLinearGradient(0,0,0,h);grad.addColorStop(0,this.lighting?'#142333':'#38434b');grad.addColorStop(1,this.lighting?'#0b141e':'#1d2831');ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);let {eye,forward,right,up}=this.camera();let focal=h*CAMERA_FOCAL/2;const project=p=>{let q=sub(p,eye),z=dot(q,forward);if(z<.2||z>100)return null;let f=focal/(z+(this.distance-z)*this.projection);return [w/2+dot(q,right)*f,h/2-dot(q,up)*f,z];};this.project=project;let faces=[],light=norm([-.55,1,.8]);for(let g of this.meshes){if(!this.visible(g))continue;let off=this.offset(g.layer),highlight=g.id>=0?(g.id===this.selected?.55:g.id===this.hover?.36:0):0;for(let f of g.faces){let a=add(f.a,off),b=add(f.b,off),c=add(f.c,off);const sightline=this.projection===1?scale(forward,-1):sub(eye,a);if(dot(f.n,sightline)<=0)continue;let A=project(a),B=project(b),C=project(c);if(!A||!B||!C)continue;let shade=this.lighting?.64+.36*Math.max(0,dot(f.n,light)):.87;let rgb=f.col.map((v,i)=>Math.round(255*(v*shade*(1-highlight)+[.41,.91,1][i]*highlight)));faces.push({p:[A,B,C],z:(A[2]+B[2]+C[2])/3,id:g.id,fill:`rgb(${rgb.join(',')})`});}}faces.sort((a,b)=>b.z-a.z);for(let f of faces){ctx.fillStyle=f.fill;ctx.strokeStyle=f.fill;ctx.lineWidth=.55;ctx.beginPath();ctx.moveTo(...f.p[0].slice(0,2));ctx.lineTo(...f.p[1].slice(0,2));ctx.lineTo(...f.p[2].slice(0,2));ctx.closePath();ctx.fill();ctx.stroke();}this.faces=faces;this.effects(t,project);}
 effects(t,project){let ctx=this.ctx,s=this.state;if(!s)return;const line=(a,b,col,width=1)=>{let A=project(a),B=project(b);if(!A||!B)return;ctx.strokeStyle=col;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(A[0],A[1]);ctx.lineTo(B[0],B[1]);ctx.stroke();};let deck=this.offset('deck')[1],rig=this.offset('rig')[1];if((this.view==='stage'&&(s.running||s.water>0))||s.water>0){ctx.fillStyle='rgba(89,164,203,.28)';for(let i=0;i<8;i++){let p=project([-4.8+i*1.2,1.68+deck,1.5*Math.sin(i*1.8)]);if(p){ctx.beginPath();ctx.ellipse(p[0],p[1],Math.max(3,25/p[2]*15),Math.max(1,5/p[2]*15),0,0,Math.PI*2);ctx.fill();}}}if(s.running){for(let i=0;i<s.intensity*6;i++){let x=-5.1+(Math.sin(i*78.233)*.5+.5)*10.2,z=-2.6+(Math.sin(i*39.17+2.4)*.5+.5)*5.7,phase=(t*(.68+(i%7)*.035)+i*.6180339)%1,y=6.26+rig-phase*(4.6+rig-deck);line([x,y,z],[x-.025,Math.max(1.67+deck,y-.25),z],this.lighting?'rgba(143,211,249,.68)':'rgba(143,211,249,.34)',.8);}}if(this.view!=='stage'){let off=this.offset('plant')[1],h=.85*s.tank/2000,pts=[[-5.1,-.5+off,3.84],[-2.5,-.5+off,3.84],[-2.5,-.5+off+h,3.84],[-5.1,-.5+off+h,3.84]].map(project);if(pts.every(Boolean)){ctx.fillStyle='rgba(65,191,227,.86)';ctx.beginPath();pts.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.closePath();ctx.fill();}if(this.flowpaths)for(let [path,rate,trace] of [[this.supplyPath,s.flow,'#82def0'],[this.returnPath,s.returned,'#80e1be']])if(rate>0)for(let j=1;j<path.length;j++){let a=add(path[j-1],[0,off,0]),b=add(path[j],[0,off,0]),n=Math.max(1,Math.ceil(Math.hypot(...sub(b,a))*3));for(let i=0;i<n;i++){let u=(i/n+t*.45)%1;line(add(a,scale(sub(b,a),u)),add(a,scale(sub(b,a),Math.min(1,u+.045))),trace,1.5);}}}}
 pick(e){let r=this.canvas.getBoundingClientRect(),p=[e.clientX-r.left,e.clientY-r.top];const side=(a,b)=> (p[0]-b[0])*(a[1]-b[1])-(a[0]-b[0])*(p[1]-b[1]);for(let i=(this.faces?.length||0)-1;i>=0;i--){let f=this.faces[i],a=side(f.p[0],f.p[1]),b=side(f.p[1],f.p[2]),c=side(f.p[2],f.p[0]);if(!((a<0||b<0||c<0)&&(a>0||b>0||c>0)))return f.id;}return -1;}
}
