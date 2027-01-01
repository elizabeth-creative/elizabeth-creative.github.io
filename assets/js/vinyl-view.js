/* The vinyl view of the Music page: a shelf of records you flip through, in three steps (all artists, one artist, one album).
   Markup and data: _includes/vinyl-view.html. Looks: assets/css/vinyl-view.css. */
(function(){
var DATA=JSON.parse(document.getElementById('vinyl-data').textContent);
if(!DATA.length)return;
var $=function(s,r){return (r||vinyls).querySelector(s)},vinyls=document.querySelector('.vinyls'),scene=$('.scene'),world=$('.world'),stage=$('.stage'),back=$('.top__back'),pa=$('.panel--artist'),pb=$('.panel--album');
var state={l:1,a:0,b:0},colors={},still=matchMedia('(prefers-reduced-motion:reduce)').matches,touching=matchMedia('(hover:none)').matches;
var R=400,W=470,T=26,LEAN=15,cols,rows;
function el(t,c,h){var e=document.createElement(t);if(c)e.className=c;if(h!=null)e.innerHTML=h;return e}
function face(p,w,h,tr,bg,c){var f=el('div','f '+(c||''));f.style.cssText='width:'+w+'px;height:'+h+'px;transform:'+tr+';background:'+bg;p.appendChild(f);return f}
function t3(x,y,z){return 'translate3d('+x+'px,'+y+'px,'+z+'px)'}
var cap=$('.cap'),SP=52,FRONT=70;
function glass(p,w,h,tr){var f=face(p,w,h,tr,'','glass');return f}
function E(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;')}
/* how deep one artist's stack is, and each row of artists only as deep as its biggest stack */
var DEEP=0;function deep(a){return Math.max(260,a.albums.length*SP+150)}
function layout(c){var z=[],y=0;for(var i=0;i<DATA.length;i+=c){var d=Math.max.apply(null,DATA.slice(i,i+c).map(deep));if(i)y+=430;/* room to see the row behind */z.push({z:y,d:d});y+=d+T}return {c:c,rows:z,deep:y}}
/* as many artists side by side as shows the records biggest */
function fit(){var best,bk=0,narrow=innerWidth<=760,sw=innerWidth*(narrow?.92:.88),sh=vinyls.clientHeight-(narrow?150:140);
  for(var c=1;c<=Math.min(DATA.length,narrow?3:8);c++){var l=layout(c),k=Math.min(sw/(c*(W+T)),sh/(l.deep*.59+(R+78)*.81));if(k>bk){bk=k;best=l}}
  return best||layout(1)}
function build(){world.innerHTML='';
  var most=Math.max.apply(null,DATA.map(function(a){return a.albums.length}));SP=Math.min(92,920/most);
  var best=fit();
  cols=best.c;rows=best.rows.length;DEEP=best.deep;
  var bw=cols*(W+T)+T,sh2=face(world,bw*.124,DEEP*.13,t3(-bw*.12,2,-DEEP*.08)+' rotateX(90deg) scale(10)','','shadow');sh2.style.background='';
  DATA.forEach(function(a,ai){var x0=(ai%cols)*(W+T)+T,row=best.rows[Math.floor(ai/cols)],D=row.d,z0=row.z+T,n=a.albums.length,bin=el('div','bin');a.x=x0;a.z=z0;a.d=D;a.bin=bin;a.recs=[];a.hits=[];a.zf=z0+D-FRONT;
    /* the front record is mirrored in the surface */
    var m=face(bin,R,R,t3(x0+(W-R)/2,0,a.zf)+' rotateX('+-LEAN+'deg) scaleY(-1)','','mirror');m.style.background='';m.style.transformOrigin='50% 0';m.style.transform=t3(x0+(W-R)/2,0,a.zf)+' rotateX('+-LEAN+'deg)';m.innerHTML='<img alt="" style="transform:scaleY(-1)" src="'+a.albums[0].cover+'">';m.style.webkitMask=m.style.mask='linear-gradient(rgba(0,0,0,.3),transparent 46%)';a.mirror=m;
    var nm=el('div','name');nm.style.cssText='width:'+(R+20)+'px;height:'+(R+78)+'px';nm.appendChild(el('div','name__card'));
    var tab=el('button','name__tab',E(a.name));tab.type='button';tab.onclick=function(e){if(state.l>1||e.detail&&under(e))return;e.stopPropagation();if(state.l===1)go({l:2,a:ai,b:0},true)};a.tab=tab;nm.appendChild(tab);
    nm.style.transform=t3(x0+(W-R-20)/2,-(R+78),a.zf-n*SP)+' rotateX('+LEAN+'deg)';bin.appendChild(nm);
    for(var i=n-1;i>=0;i--)(function(i){var r=el('div','rec');r.style.width=r.style.height=R+'px';r.innerHTML='<img alt="" src="'+a.albums[i].cover+'"><div class="shade"></div>';a.recs[i]=r;bin.appendChild(r);
      /* where the record rests: this is what the mouse feels, so nothing jumps when it slides up */
      var h=face(bin,R,R,t3(x0+(W-R)/2,-R,a.zf-i*SP+7)+' rotateX('+LEAN+'deg)','transparent','hit');h.dataset.a=ai;h.dataset.b=i;a.hits[i]=h})(i);
    world.appendChild(bin);place(a,-1)});
  for(var r=0;r<rows;r++)glass(world,bw+30,118,t3(-15,-112,best.rows[r].z+T+best.rows[r].d-FRONT+44))}
/* how far a record slides up: browsing, zoomed in, or all the way out. The front one is already in full view, so it only nudges */
var pull=-1; /* the record that was clicked, pulled about two thirds out */
function rise(i){return state.l===1?(i?.32:.04):i===pull?(i?.62:.24):(i?.34:.06)}
function place(a,sel,far){a.sel=sel;a.recs.forEach(function(r,i){var up=i===sel?R*(far||rise(i)):0;
  r.style.transform=t3(a.x+(W-R)/2,-R,a.zf-i*SP)+' rotateX('+LEAN+'deg) translate3d(0px,'+(-up)+'px,0px)';r.classList.toggle('up',i===sel)});a.mirror.style.opacity=sel===0?0:1}
/* Which record is the mouse on?
   Sweeping: whichever record's own edge is under the mouse, so you can flip through quickly in either direction.
   Once a record has been up for a moment it holds on: you can move around on all of it. Moving up past its top gives you the one right behind it,
   then the next, all the way to the back. Moving down onto a record in front gives you that one. The front record never holds on, since nothing of it is hidden. */
var since=0;
function under(e,hold){var l=document.elementsFromPoint(e.clientX,e.clientY),h=null;for(var i=0;i<l.length;i++){if(l[i].closest('.panel,.top'))return null;if(l[i].classList.contains('hit')){h={a:+l[i].dataset.a,b:+l[i].dataset.b};break}}
  if(!hold&&Date.now()-since<280)return h;
  for(var ai=0;ai<DATA.length;ai++){var a=DATA[ai],s=a.sel;if(s==null||s<1||state.l>1&&ai!==state.a)continue;if(h&&h.a===ai&&h.b<s)continue;
    for(var b=s;b<a.hits.length;b++){var q=a.hits[b].getBoundingClientRect(),m=b===s?8:0;if(e.clientX>q.left-10&&e.clientX<q.right+10&&e.clientY<q.bottom+10&&e.clientY>q.top-rise(b)*q.height-m)return {a:ai,b:b,held:true}}}
  return h}
function same(x,y){return x&&y?x.a===y.a&&x.b===y.b:!x&&!y}
/* calm: no reacting while the camera moves */
var hot=null,calm=0,next,wait;
function lift(h){since=h&&h.held?0:Date.now();if(state.l===2){if(h&&h.a===state.a&&h.b!==state.b)pick(h.b,true);return}
  if(hot&&(!h||h.a!==hot.a))place(DATA[hot.a],-1);hot=h;
  if(!h){cap.classList.remove('show');vinyls.classList.remove('lit');return}
  var x=DATA[h.a].albums[h.b];place(DATA[h.a],h.b);accent(x.cover);vinyls.classList.add('lit');vinyls.style.setProperty('--gx',(cols===1?50:25+50*((h.a%cols)/(cols-1)))+'%');cap.innerHTML='<b>'+E(x.title)+'</b>'+(/,$/.test(x.title)?' ':', ')+x.year;cap.classList.add('show')}
/* a short pause before lifting lets you sweep past records, a longer one before putting down forgives a slip */
function aim(h){var now=state.l===1?hot:{a:state.a,b:state.b};if(wait&&same(h,next))return;clearTimeout(wait);wait=0;if(same(h,now)||state.l===2&&!h)return;next=h;wait=setTimeout(function(){wait=0;lift(next)},h?40:0)}
scene.addEventListener('mousemove',function(e){if(touching||state.l===3||Date.now()<calm)return;var h=under(e);scene.style.cursor=h?'pointer':'';aim(h)});
scene.addEventListener('mouseleave',function(){if(state.l===1)aim(null);else{clearTimeout(wait);wait=0}});
/* the wheel flips through the stack */
var spin=0,spun=0;addEventListener('pointerdown',function(){vinyls.classList.add('mouse')},true);addEventListener('keydown',function(){vinyls.classList.remove('mouse')},true);
scene.addEventListener('wheel',function(e){var c=state.l===1?hot:state.l===2?{a:state.a,b:state.b}:null;if(!c||Date.now()<calm||Date.now()-spun<120)return;spin+=e.deltaY;if(Math.abs(spin)<60)return;var b=c.b+(spin<0?1:-1);spin=0;spun=Date.now();if(b<0||b>=DATA[c.a].albums.length)return;clearTimeout(wait);wait=0;lift({a:c.a,b:b,held:true})},{passive:true});
function lum(c){var f=function(n){var k=(n+c.h/30)%12,v=c.l-c.s*Math.min(c.l,1-c.l)*Math.max(-1,Math.min(k-3,9-k,1));return v<=.04?v/12.92:Math.pow((v+.055)/1.055,2.4)};return .2126*f(0)+.7152*f(8)+.0722*f(4)}
function color(src,cb){if(colors[src])return cb(colors[src]);var im=new Image();im.onload=function(){var n=28,k=document.createElement('canvas');k.width=k.height=n;var g=k.getContext('2d',{willReadFrequently:true});g.drawImage(im,0,0,n,n);var d=g.getImageData(0,0,n,n).data,b={};
  for(var i=0;i<d.length;i+=4){var r=d[i]/255,gg=d[i+1]/255,bl=d[i+2]/255,M=Math.max(r,gg,bl),m=Math.min(r,gg,bl),L=(M+m)/2,X=M-m;if(!X)continue;var S=X/(1-Math.abs(2*L-1)||1),h=M===r?((gg-bl)/X+6)%6:M===gg?(bl-r)/X+2:(r-gg)/X+4;h*=60;var q=Math.floor(h/20),w=S*X*(L>.12?1:.2);b[q]=b[q]||{w:0,h:0,s:0};b[q].w+=w;b[q].h+=h*w;b[q].s+=S*w}
  var best=null;for(var x in b)if(!best||b[x].w>best.w)best=b[x];var out=best&&best.w>6?{h:best.h/best.w,s:Math.min(.6,Math.max(.35,best.s/best.w)),l:.7}:{h:40,s:.04,l:.85};while(lum(out)<.42&&out.l<.9)out.l+=.02;colors[src]=out;cb(out)};im.src=src}
var want;function accent(src){want=src;color(src,function(c){if(want===src)vinyls.style.setProperty('--accent','hsl('+c.h+' '+c.s*100+'% '+c.l*100+'%)')})}
/* the camera: fit a block of the world into a part of the screen */
function camera(){var W0=innerWidth,H0=vinyls.clientHeight,p=W0<=760,a=DATA[state.a],pitch,b,s;
  if(state.l===1){pitch=36;b={x0:-15,x1:cols*(W+T)+T+15,y0:-(R+78),z0:0,z1:DEEP+T,f:1};s=p?{x:14,y:104,w:W0-28,h:H0-150}:{x:W0*.06,y:W0<1200?118:84,w:W0*.88,h:H0-(W0<1200?174:140)}}
  else{pitch=state.l===2?30:22;b={x0:a.x-T,x1:a.x+W+T,y0:-R*(state.l===2?1.52:1.62),z0:a.z,z1:a.z+a.d+T};s=p?{x:20,y:54,w:W0-40,h:H0*.43-64}:state.l===2?{x:W0*.03,y:20,w:W0*.48,h:H0+34}:{x:W0*.03,y:64,w:W0*.48,h:H0-110}}
  var rad=pitch*Math.PI/180,co=Math.cos(rad),si=Math.sin(rad);
  /* screen height of the block: the back at its full height, the front at the floor */
  var top=b.y0*co+(b.z0+60)*si,bot=b.z1*si,k=Math.min(s.w/(b.x1-b.x0)*.93,s.h/(bot-top)*.95,state.l===1?.95:1.3);if(state.l===3)k*=1.25;
  var cx=s.x+s.w/2,cy=s.y+s.h/2;scene.style.perspectiveOrigin=cx+'px '+cy+'px';
  var fz=(b.z0+b.z1)/2,mid=(top+bot)/2,fy=(mid-fz*si)/co;
  world.style.transform=t3(cx,cy,0)+' rotateX('+-pitch+'deg) scale3d('+k+','+k+','+k+') '+t3(-(b.x0+b.x1)/2,-fy,-fz);
  if(state.l===1)vinyls.style.setProperty('--tab',Math.max(30,(p?15:22)/k)+'px');DATA.forEach(function(d){d.tab.style.setProperty('font-size','min(var(--tab),'+Math.floor((R-10)/(d.name.length*.56))+'px)','important')})}
function pick(i,peek){pull=peek?-1:i;state.b=i;var a=DATA[state.a];place(a,i);
  pa.querySelectorAll('.item').forEach(function(b,k){b.classList.toggle('sel',k===i);if(k===i){var l=$('.list',pa),t=b.getBoundingClientRect(),q=l.getBoundingClientRect();if(t.top<q.top)l.scrollTop-=q.top-t.top+4;else if(t.bottom>q.bottom)l.scrollTop+=t.bottom-q.bottom+4}});accent(a.albums[i].cover)}
function drawArtist(){var a=DATA[state.a];$('h2',pa).textContent=a.name;$('.panel__by',pa).textContent=a.albums.length+(a.albums.length>1?' albums reviewed':' album reviewed');
  var ul=$('.list',pa);ul.innerHTML='';a.albums.forEach(function(x,i){var li=el('li'),b=el('button','item','<span class="item__t">'+E(x.title)+'</span><span class="item__y">'+x.year+'</span><span class="mark">'+(x.tier||'')+'</span>');b.type='button';
    b.onmouseenter=function(){if(state.l===2&&!touching){if(state.b!==i)pick(i);b.focus({preventScroll:true})}};b.onfocus=function(){if(state.l===2&&!touching&&state.b!==i)pick(i)};
    b.onclick=function(){if(touching&&state.b!==i)return pick(i);openAlbum(i)};li.appendChild(b);ul.appendChild(li)})}
function openAlbum(i){if(state.l!==2)return;clearTimeout(wait);wait=0;if(state.b!==i)pick(i);if(still)return go({l:3,a:state.a,b:i},true);
  /* first all the way up out of the stack, then toward you */
  calm=Date.now()+1500;vinyls.classList.add('lifting');place(DATA[state.a],i,1.04);setTimeout(function(){vinyls.classList.remove('lifting');if(state.l===2&&state.b===i)go({l:3,a:state.a,b:i},true)},400)}
/* where a record will be once the camera has settled */
function landing(rec){var w=world.style.transform,s=scene.style.perspectiveOrigin,tr=rec.style.transition;world.style.transition=scene.style.transition=rec.style.transition='none';var now=getComputedStyle(world).transform;camera();var q=$('img',rec).getBoundingClientRect();q={left:q.left,top:q.top,width:q.width};world.style.transform=now;world.offsetWidth;world.style.transition=scene.style.transition='';rec.style.transition=tr;return q}
function crowd(t){var p=0,g=0;t.forEach(function(a,i){t.slice(i+1).forEach(function(b){if(!a.r||!b.r||a.r===b.r||a.p===b.p)return;p++;if((a.r<b.r)===(a.p>b.p))g++})});return p?Math.round(g/p*100)+'%':''}
function drawAlbum(){var a=DATA[state.a],x=a.albums[state.b],m=crowd(x.tracks);$('h2',pb).textContent=x.title;$('.panel__by',pb).textContent=a.name+', '+x.year;$('.mark',pb).textContent=x.tier;
  $('.facts',pb).innerHTML=(x.fav?'<dt>Favorite</dt><dd>'+E(x.fav)+'</dd>':'')+(x.least?'<dt>Least favorite</dt><dd>'+E(x.least)+'</dd>':'')+(m?'<dt>Crowd match</dt><dd>'+m+'</dd>':'');
  $('.read',pb).href=x.url;$('.stage img').src=x.cover;$('.stage .album__label').textContent=x.tier;
  var ul=$('.songs',pb),box=$('.say',pb),say=$('p',box),has=x.tracks.some(function(t){return t.c});ul.innerHTML='';ul.parentNode.scrollTop=0;box.style.display=has?'':'none';box.classList.add('idle');say.textContent=(touching?'Tap':'Hover over')+' a song to see what I thought.';
  x.tracks.forEach(function(t){var li=el('li'),b=el('button','song','<b>'+(t.tier||'')+'</b><span>'+E(t.t)+'</span>');b.type='button';
    b.onmouseenter=b.onclick=b.onfocus=function(){if(!t.c)return;ul.querySelectorAll('.sel').forEach(function(s){s.classList.remove('sel')});b.classList.add('sel');box.classList.remove('idle');say.innerHTML=t.c;box.scrollTop=0};li.appendChild(b);ul.appendChild(li)})}
function apply(n){var o=state;hot=null;since=0;calm=Date.now()+(o.l===n.l?0:950);cap.classList.remove('show');state=n;vinyls.classList.toggle('lit',n.l>1);if(n.l>1)vinyls.style.setProperty('--gx',innerWidth>760?'27%':'50%');var a=DATA[n.a];DATA.forEach(function(x,i){x.tab.tabIndex=n.l===1?0:-1;x.bin.classList.toggle('on',i===n.a);if(n.l===1||i!==n.a)place(x,-1);if(n.l<3&&o.l<3)x.recs.forEach(function(r){r.classList.remove('gone')})});
  if(n.l>1&&(o.l===1||o.a!==n.a||!pa.dataset.ok)){pa.dataset.ok=1;drawArtist()}
  clearTimeout(wait);wait=0;stage.getAnimations().forEach(function(x){x.cancel()});stage.classList.remove('home');
  var home=o.l===3&&n.l===2&&o.a===n.a&&!still;
  if(n.l>1)pick(n.b);if(n.l===3&&!still)place(a,n.b,1.04);
  var from=n.l===3?$('img',a.recs[n.b]).getBoundingClientRect():null;if(n.l===3)drawAlbum();
  vinyls.dataset.level=n.l;camera();
  if(n.l===3){a.recs[n.b].classList.add('gone');stage.classList.remove('out');if(!still){var s=stage.getBoundingClientRect(),k=from.width/s.width;stage.style.transformOrigin='0 0';stage.animate([{transform:t3(from.left-s.left,from.top-s.top,0)+' scale('+k+')'},{transform:'none'}],{duration:800,easing:'cubic-bezier(.4,.05,.15,1)'})}
    setTimeout(function(){if(state.l===3)stage.classList.add('out')},still?0:640)}
  else{stage.classList.remove('out');DATA.forEach(function(x){x.recs.forEach(function(r){if(!(home&&r===a.recs[n.b]))r.classList.remove('gone')})});
    if(home){/* back over the stack, then down into its place */
      var rec=a.recs[n.b];place(a,n.b,1.04);var q=landing(rec);camera();stage.classList.add('home');stage.style.transformOrigin='0 0';var z=stage.getBoundingClientRect();calm=Date.now()+950;
      var fly=stage.animate([{transform:'none'},{transform:t3(q.left-z.left,q.top-z.top,0)+' scale('+q.width/z.width+')'}],{duration:620,delay:160,easing:'cubic-bezier(.4,.05,.15,1)',fill:'forwards'});
      fly.onfinish=function(){rec.classList.remove('gone');rec.offsetWidth;stage.classList.remove('home');fly.cancel();if(state.l===2&&state.b===n.b)place(a,n.b)}}}
  back.innerHTML='&larr; '+(n.l===3?E(a.name):'All artists');pa.inert=n.l!==2;pb.inert=n.l!==3;
  if(n.l===1&&o.l>1)DATA[o.a].tab.focus({preventScroll:true});if(n.l===2&&!touching)pa.querySelectorAll('.item')[n.b].focus({preventScroll:true});if(n.l===3)$('h2',pb).focus({preventScroll:true})}
function go(n,push){if(push&&state.l===2)history.replaceState({vinyls:{l:2,a:state.a,b:state.b}},'');if(push)history.pushState({vinyls:n},'');apply(n)}
function snap(){world.style.transition='none';scene.style.transition='none';camera();world.offsetWidth;world.style.transition=scene.style.transition=''}
/* the page's menu stays on top, and the vinyls fill the rest of the window */
var root=document.documentElement,page=document.querySelector('.initial-content'),mast=document.querySelector('.masthead');
function size(){root.style.setProperty('--masthead',(mast?mast.offsetHeight:0)+'px');vinyls.style.setProperty('--vh',vinyls.clientHeight/100+'px')}
/* nothing behind the vinyls can be tabbed to (the footer isn't on the page yet the first time this runs) */
function behind(){[page,document.querySelector('.page__footer')].forEach(function(x){if(x)x.inert=!vinyls.hidden})}
addEventListener('DOMContentLoaded',behind);
function open(){scrollTo(0,0);vinyls.hidden=false;root.classList.add('vinyls-open');behind();size();if(!world.firstChild)build();apply({l:1,a:0,b:0});snap()}
function close(){vinyls.hidden=true;root.classList.remove('vinyls-open');behind()}
/* /music/ is the covers, /music/#vinyls is the vinyls */
function show(){var s=history.state&&history.state.vinyls;if(location.hash!=='#vinyls')close();else{if(vinyls.hidden)open();if(!s||!DATA[s.a]||!DATA[s.a].albums[s.b])s={l:1,a:0,b:0};if(s.l!==state.l||s.a!==state.a||s.b!==state.b)apply(s)}
  switches.forEach(function(x){x.querySelectorAll('button').forEach(function(b){b.setAttribute('aria-pressed',(b.dataset.view==='covers')===vinyls.hidden)})})}
var switches=[].slice.call(document.querySelectorAll('.view-switch'));
switches.forEach(function(x){x.hidden=false;x.addEventListener('click',function(e){var b=e.target.closest('button');if(!b||b.getAttribute('aria-pressed')==='true')return;
  history.pushState(null,'',location.pathname+location.search+(b.dataset.view==='vinyls'?'#vinyls':''));show();
  var on=(vinyls.hidden?page:vinyls).querySelector('.view-switch [aria-pressed="true"]');if(on)on.focus({preventScroll:true})})});
back.onclick=function(){history.back()};
addEventListener('popstate',show);
scene.addEventListener('click',function(e){if(Date.now()<calm)return;if(state.l===3)return history.back();var h=under(e,true);
  if(state.l===1){if(h)go({l:2,a:h.a,b:h.b},true);return}
  if(h&&h.a===state.a){if(touching&&h.b!==state.b)pick(h.b);else openAlbum(h.b);return}
  /* a near miss does nothing; only a click well away from the records goes back */
  var near=DATA[state.a].hits.some(function(x){var q=x.getBoundingClientRect();return e.clientX>q.left-50&&e.clientX<q.right+50&&e.clientY>q.top-90&&e.clientY<q.bottom+50});if(!near)history.back()});
addEventListener('keydown',function(e){if(vinyls.hidden||searching)return;if(e.key==='Escape'&&state.l>1)history.back();if(state.l===2&&(e.key==='ArrowDown'||e.key==='ArrowUp')){e.preventDefault();var n=DATA[state.a].albums.length,i=(state.b+(e.key==='ArrowDown'?1:n-1))%n;pick(i);pa.querySelectorAll('.item')[i].focus({preventScroll:true})}});
addEventListener('resize',function(){if(vinyls.hidden)return;size();if(fit().c!==cols){build();if(state.l>1)place(DATA[state.a],state.b)}snap()});
/* the search page needs the window to itself */
var searching=false;if(page)new MutationObserver(function(){searching=page.classList.contains('is--hidden');vinyls.classList.toggle('is-away',searching);root.classList.toggle('vinyls-open',!vinyls.hidden&&!searching)}).observe(page,{attributes:true,attributeFilter:['class']});
document.body.appendChild(vinyls);show();
})();
