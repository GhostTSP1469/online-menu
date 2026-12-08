<script setup lang="ts">
import icGrid from '@phosphor-icons/core/assets/light/squares-four-light.svg?raw'
import icList from '@phosphor-icons/core/assets/light/rows-light.svg?raw'
import type {Dish,Menu} from '~~/shared/types'
const {data}=await useFetch<Menu>('/api/menu')
const menu=computed<Menu>(()=>data.value||{currency:'с',categories:[],items:[]})
const {count,total,loaded,sync}=useCart()
const cartOpen=ref(false)
const viewing=ref<Dish|null>(null)
const list=ref(false)
onMounted(()=>{try{list.value=localStorage.getItem('om-view')==='list'}catch{}})
watch(list,v=>{try{localStorage.setItem('om-view',v?'list':'grid')}catch{}})
const bump=ref(false)
watch(count,(n,o)=>{
  if(n<=o)return
  bump.value=false
  requestAnimationFrame(()=>{bump.value=true})
  setTimeout(()=>{bump.value=false},520)
})
const q=ref('')
const active=ref(menu.value.categories[0]?.id||'')
const tabsEl=ref<HTMLElement>()
const titles=computed(()=>Object.fromEntries(menu.value.categories.map(c=>[c.id,c.title])))

const groups=computed(()=>{
  const s=q.value.trim().toLowerCase()
  return menu.value.categories.map(c=>({...c,items:menu.value.items.filter(i=>i.category===c.id&&(!s||(i.name+' '+i.en+' '+i.composition).toLowerCase().includes(s)))})).filter(g=>g.items.length)
})

const site=(useRuntimeConfig().public.siteUrl as string||useRequestURL().origin).replace(/\/$/,'')
const title='Набережная — меню ресторана и заказ онлайн'
const description=computed(()=>{
  const cats=menu.value.categories.slice(0,6).map(c=>c.title.toLowerCase()).join(', ')
  return `Меню ресторана «Набережная»${cats?`: ${cats} и другое`:''}. Цены, состав и вес блюд с фото. Заказ онлайн с доставкой.`
})
const IN='https://schema.org/InStock',OUT='https://schema.org/OutOfStock'
const ld=computed(()=>({
  '@context':'https://schema.org',
  '@type':'Restaurant',
  name:'Набережная',
  url:site+'/menu',
  image:site+'/og.jpg',
  logo:site+'/logo.png',
  currenciesAccepted:'TJS',
  hasMenu:{
    '@type':'Menu',
    name:'Меню ресторана «Набережная»',
    inLanguage:'ru',
    hasMenuSection:menu.value.categories.map(c=>({
      '@type':'MenuSection',
      name:c.title,
      hasMenuItem:menu.value.items.filter(d=>d.category===c.id).map(d=>({
        '@type':'MenuItem',
        name:d.name,
        ...(d.composition?{description:d.composition}:{}),
        ...(d.image?{image:site+d.image}:{}),
        offers:d.variants.map(v=>({'@type':'Offer',price:String(v.price),priceCurrency:'TJS',...(v.label?{name:v.label}:{}),availability:d.available===false?OUT:IN}))
      }))
    })).filter(s=>s.hasMenuItem.length)
  }
}))
useSeoMeta({
  title,
  description,
  ogTitle:title,
  ogDescription:description,
  ogType:'website',
  ogLocale:'ru_RU',
  ogSiteName:'Набережная',
  ogUrl:site+'/menu',
  ogImage:site+'/og.jpg',
  ogImageWidth:1200,
  ogImageHeight:630,
  ogImageAlt:'Ресторан «Набережная»',
  twitterCard:'summary_large_image',
  twitterTitle:title,
  twitterDescription:description,
  twitterImage:site+'/og.jpg'
})
useHead({
  link:[{rel:'canonical',href:site+'/menu'}],
  script:[{type:'application/ld+json',innerHTML:computed(()=>JSON.stringify(ld.value).replace(/</g,'\\u003c'))}]
})

watch([loaded,menu],()=>{if(loaded.value&&data.value)sync(data.value)},{immediate:true})
onMounted(()=>{
  const refresh=()=>{if(document.visibilityState==='visible')refreshNuxtData()}
  document.addEventListener('visibilitychange',refresh)
  onBeforeUnmount(()=>document.removeEventListener('visibilitychange',refresh))
})

const drag={on:false,moved:false,x:0,left:0}
function dragStart(e:PointerEvent){
  if(e.pointerType!=='mouse'||e.button!==0||!tabsEl.value)return
  drag.on=true;drag.moved=false;drag.x=e.clientX;drag.left=tabsEl.value.scrollLeft
}
function dragMove(e:PointerEvent){
  if(!drag.on||!tabsEl.value)return
  const dx=e.clientX-drag.x
  if(!drag.moved&&Math.abs(dx)>4){drag.moved=true;tabsEl.value.setPointerCapture(e.pointerId);tabsEl.value.classList.add('dragging')}
  if(drag.moved)tabsEl.value.scrollLeft=drag.left-dx
}
function dragEnd(){
  drag.on=false
  tabsEl.value?.classList.remove('dragging')
  setTimeout(()=>{drag.moved=false},0)
}
function onTabsWheel(e:WheelEvent){
  if(!tabsEl.value||Math.abs(e.deltaX)>Math.abs(e.deltaY))return
  tabsEl.value.scrollLeft+=e.deltaY
  e.preventDefault()
}
function go(id:string){
  if(drag.moved){drag.moved=false;return}
  active.value=id
  lock=true
  clearTimeout(lockTimer)
  const done=()=>{clearTimeout(lockTimer);lockTimer=setTimeout(()=>{lock=false},80)}
  window.addEventListener('scrollend',done,{once:true})
  lockTimer=setTimeout(()=>{lock=false;window.removeEventListener('scrollend',done)},1200)
  document.getElementById('cat-'+id)?.scrollIntoView({behavior:'smooth',block:'start'})
}
let lock=false
let lockTimer:ReturnType<typeof setTimeout>|undefined
watch(active,id=>{
  const t=tabsEl.value?.querySelector<HTMLElement>(`[data-id="${id}"]`)
  t?.scrollIntoView({behavior:'smooth',inline:'center',block:'nearest'})
})
let obs:IntersectionObserver|undefined
function observe(){
  obs?.disconnect()
  obs=new IntersectionObserver(es=>{
    if(lock)return
    const vis=es.filter(e=>e.isIntersecting).sort((a,b)=>a.boundingClientRect.top-b.boundingClientRect.top)[0]
    if(vis)active.value=(vis.target as HTMLElement).dataset.cat!
  },{rootMargin:'-140px 0px -60% 0px'})
  document.querySelectorAll('[data-cat]').forEach(el=>obs!.observe(el))
}
onMounted(observe)
watch(groups,()=>nextTick(observe))
onBeforeUnmount(()=>obs?.disconnect())
</script>

<template>
  <div class="page">
    <header class="nav-wrap">
      <div class="nav">
        <a href="/" class="brand" aria-label="Набережная, на главную">
          <img src="/logo.png" alt="" width="36" height="36">
          <span>Набережная</span>
        </a>
        <label class="search">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
          <input v-model="q" type="search" placeholder="Найти блюдо" aria-label="Поиск по меню" enterkeyhint="search">
        </label>
        <div class="view" role="group" aria-label="Вид меню">
          <button type="button" :class="{on:!list}" :aria-pressed="!list" aria-label="Плиткой" @click="list=false" v-html="icGrid"/>
          <button type="button" :class="{on:list}" :aria-pressed="list" aria-label="Списком" @click="list=true" v-html="icList"/>
        </div>
        <button type="button" class="cart-btn" :class="{has:count,bump}" @click="cartOpen=true" :aria-label="count?'Корзина: '+count+' на '+total+' сомони':'Корзина пуста'">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 7h12l-1 13H7z"/><path d="M9 7a3 3 0 0 1 6 0"/></svg>
          <span class="cb-label">{{count?total+' с':'Корзина'}}</span>
          <i v-if="count" class="cb-count num">{{count}}</i>
        </button>
      </div>
    </header>

    <div id="top" class="wrap">

      <div class="chips">
        <nav ref="tabsEl" class="tabs" aria-label="Категории" @pointerdown="dragStart" @pointermove="dragMove" @pointerup="dragEnd" @pointercancel="dragEnd" @wheel="onTabsWheel">
          <button v-for="g in groups" :key="g.id" type="button" :data-id="g.id" :class="{on:g.id===active}" @click="go(g.id)">
            <CatIcon :id="g.id" class="tic"/>{{g.title}}<span class="num">{{g.items.length}}</span>
          </button>
        </nav>
      </div>

      <div class="layout">
      <aside class="side" aria-label="Разделы меню">
        <p class="side-title">Меню</p>
        <ul>
          <li v-for="g in groups" :key="g.id">
            <button type="button" :class="{on:g.id===active}" @click="go(g.id)">
              <CatIcon :id="g.id" class="ic"/>
              <span class="t">{{g.title}}</span>
              <span class="c num">{{g.items.length}}</span>
            </button>
          </li>
        </ul>
      </aside>
      <main class="menu">
        <div v-if="!groups.length" class="nothing">
          <p class="nothing-title">{{q?'Ничего не нашли':'Меню обновляется'}}</p>
          <p v-if="q">Попробуйте другое название или ингредиент.</p>
          <button v-if="q" type="button" class="pill pill-light" @click="q=''">
            Сбросить поиск
            <span class="ico"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></span>
          </button>
        </div>
        <section v-for="(g,gi) in groups" :id="'cat-'+g.id" :key="g.id" :data-cat="g.id" class="cat">
          <header v-reveal class="cat-head">
            <h2>{{g.title}}</h2>
            <p v-if="g.en">{{g.en}}</p>
          </header>
          <div class="grid" :class="{list}">
            <DishCard v-for="(d,i) in g.items" :key="d.id" v-reveal="(i%4)*70" :dish="d" :row="list" :eager="gi===0&&i<3" @open="viewing=$event"/>
          </div>
        </section>
      </main>
      </div>

      <footer class="site-foot">
        <img src="/logo.png" alt="" width="56" height="56">
        <div>
          <b>Набережная</b>
          <p>Ресторан. Цены в сомони.</p>
        </div>
        <a href="#top" class="up">Наверх</a>
      </footer>
    </div>

    <Transition name="pop">
      <button v-if="count" type="button" class="cart-fab" :class="{bump}" @click="cartOpen=true" :aria-label="'Корзина: '+count+' позиций на '+total+' сомони'">
        <span class="badge num">{{count}}</span>
        <span class="lbl">Ваш заказ</span>
        <b class="num">{{total}} с</b>
        <span class="ico"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></span>
      </button>
    </Transition>

    <DishView v-model="viewing" :category="viewing?titles[viewing.category]:''"/>
    <CartSheet v-model="cartOpen"/>
  </div>
</template>

<style scoped>
.page{padding-bottom:calc(110px + env(safe-area-inset-bottom))}
.wrap{max-width:1320px;margin:0 auto;padding:0 max(20px,env(safe-area-inset-left)) 0 max(20px,env(safe-area-inset-right))}
.nav-wrap{position:sticky;top:0;z-index:30;padding:0 max(20px,env(safe-area-inset-left));background:var(--bg);border-bottom:1px solid rgba(201,163,90,.22)}
.nav{max-width:1320px;margin:0 auto;height:72px;display:flex;align-items:center;gap:20px}
.brand{display:flex;align-items:center;gap:10px;color:var(--ink);text-decoration:none;flex:none;padding-right:6px}
.brand img{width:40px;height:40px;border-radius:50%}
.brand span{font:italic 600 22px/1 var(--display)}
.search{flex:1;min-width:0;display:flex;align-items:center;gap:10px;height:44px;padding:0 16px;border-radius:6px;background:var(--surface);box-shadow:inset 0 0 0 1px var(--line);transition:background .3s var(--ease),box-shadow .3s;cursor:text}
.search:focus-within{background:rgba(255,255,255,.08);box-shadow:inset 0 0 0 1px rgba(255,255,255,.14)}
.search svg{width:18px;height:18px;fill:none;stroke:var(--muted);stroke-width:1.8;flex:none}
.search input{flex:1;min-width:0;background:transparent;border:0;outline:0;color:var(--ink);font:inherit;font-size:15px}
.search input::placeholder{color:var(--muted)}
.search input::-webkit-search-cancel-button{filter:invert(1) opacity(.5)}
.cart-btn{position:relative;flex:none;display:flex;align-items:center;gap:8px;height:44px;padding:0 18px 0 16px;border:0;border-radius:6px;background:transparent;box-shadow:inset 0 0 0 1px rgba(201,163,90,.4);color:var(--ink);font:600 14px/1 var(--body);transition:background .3s var(--ease),color .3s,transform .2s var(--ease)}
.cart-btn:hover{background:rgba(255,255,255,.11)}
.cart-btn:active{transform:scale(.96)}
.cart-btn.has{background:var(--leaf-grad);color:var(--leaf-ink)}
.cart-btn svg{width:19px;height:19px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linejoin:round;stroke-linecap:round}
.cart-btn.has .cb-label{font-family:var(--body);font-variant-numeric:tabular-nums}
.cb-count{position:absolute;top:-4px;right:-4px;min-width:20px;height:20px;padding:0 5px;border-radius:6px;background:var(--bg);color:var(--leaf);font-size:11px;font-style:normal;font-weight:600;line-height:20px;text-align:center;box-shadow:0 0 0 2px var(--bg)}
.bump{animation:bump .5s var(--ease)}
@keyframes bump{30%{transform:scale(1.08)}}
.cart-fab.bump{animation:bumpfab .5s var(--ease)}
@keyframes bumpfab{30%{transform:translateX(-50%) scale(1.04)}}
.chips{position:sticky;top:73px;z-index:20;margin:0 calc(50% - 50vw);padding:14px calc(50vw - 50%);background:var(--bg);border-bottom:1px solid var(--line)}
.tabs{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;scroll-snap-type:x proximity;mask-image:linear-gradient(90deg,#000 92%,transparent)}
.tabs::-webkit-scrollbar{display:none}
@media (hover:hover){.tabs{cursor:grab;user-select:none}}
.tabs.dragging{cursor:grabbing;scroll-snap-type:none}
.tabs.dragging button{pointer-events:none}
.tabs button{flex:none;scroll-snap-align:start;display:flex;align-items:center;gap:8px;height:40px;padding:0 16px;border:0;border-radius:0;background:transparent;color:var(--ink2);font:500 14px/1 var(--body);white-space:nowrap;transition:background .3s var(--ease),color .3s,box-shadow .3s}
.tabs button span{font-size:11px;color:var(--muted);transition:color .3s}
.tabs button:hover{color:var(--ink)}
.tabs button.on{color:var(--leaf);box-shadow:inset 0 -2px 0 var(--leaf)}
.tabs button.on span{color:var(--leaf)}
.layout{display:grid;grid-template-columns:250px minmax(0,1fr);gap:48px;align-items:start;margin-top:40px}
.side{position:sticky;top:92px;max-height:calc(100dvh - 112px);overflow-y:auto;scrollbar-width:thin;scrollbar-color:var(--surface-3) transparent;padding:4px 18px 4px 0;border-right:1px solid rgba(201,163,90,.18)}
.side-title{margin:0 8px 14px;font:italic 600 26px/1 var(--display);color:var(--leaf)}
.side ul{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:2px}
.side button{position:relative;display:flex;align-items:center;gap:12px;width:100%;padding:8px 12px 8px 8px;border:0;border-radius:6px;background:transparent;color:var(--ink2);text-align:left;font:500 14.5px/1.2 var(--body);transition:background .25s var(--ease),color .25s}
.side button:hover{background:rgba(255,255,255,.05);color:var(--ink)}
.side button::before{content:'';position:absolute;right:-19px;top:50%;width:3px;height:0;border-radius:0 3px 3px 0;background:var(--leaf-grad);transform:translateY(-50%);transition:height .35s var(--ease)}
.side button.on{background:rgba(201,163,90,.12);color:var(--ink)}
.side button.on::before{height:60%}
.side .ic{flex:none;width:40px;height:40px;border-radius:50%;font-size:22px;color:var(--leaf);box-shadow:inset 0 0 0 1px rgba(201,163,90,.3);transition:background .3s var(--ease),color .3s,box-shadow .3s}
.tabs .tic{font-size:18px;color:var(--leaf);margin-right:-2px}
.side button.on .ic{background:var(--leaf-grad);color:var(--leaf-ink);box-shadow:none}
.side button:hover .ic{box-shadow:inset 0 0 0 1px var(--leaf)}
.side .t{flex:1;min-width:0}
.side .c{font-size:12px;color:var(--muted)}
.side button.on .c{color:var(--leaf)}
.layout .grid{grid-template-columns:repeat(3,minmax(0,1fr))}
.layout .grid>:deep(.wide){grid-row:auto}
@media (min-width:1024px){.chips{display:none}}
@media (max-width:1023px){.layout{display:block;margin-top:0}.side{display:none}}
@media (min-width:768px) and (max-width:1023px){.layout .grid{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media (max-width:767px){.layout .grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (max-width:340px){.layout .grid{grid-template-columns:1fr}}
.view{display:flex;flex:none;padding:3px;border-radius:6px;box-shadow:inset 0 0 0 1px var(--line)}
.view button{display:grid;place-items:center;width:38px;height:38px;border:0;border-radius:4px;background:transparent;color:var(--muted);transition:background .2s,color .2s}
.view button:hover{color:var(--ink)}
.view button.on{background:rgba(201,163,90,.14);color:var(--leaf)}
.view :deep(svg){width:20px;height:20px;fill:currentColor}
.layout .grid.list,.grid.list{grid-template-columns:repeat(2,minmax(0,1fr));gap:0 48px}
@media (max-width:767px){.layout .grid.list,.grid.list{grid-template-columns:1fr}.view button{width:34px;height:36px}}
.cat{scroll-margin-top:140px;padding-top:56px}
@media (min-width:1024px){.cat{scroll-margin-top:96px}.cat:first-child{padding-top:0}}
.cat:first-child{padding-top:24px}
.cat-head{margin:0 0 28px}
.cat-head h2{margin:0;font:700 clamp(30px,4.4vw,56px)/1 var(--display);letter-spacing:-.01em}
.cat-head p{margin:10px 0 0;color:var(--muted);font-size:15px}
.grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:40px 20px}
.grid>:deep(.wide){grid-column:span 2;grid-row:span 2}
@media (max-width:1100px){.grid{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media (max-width:767px){.grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:28px 12px}.grid>:deep(.wide){grid-row:auto}}
@media (max-width:340px){.grid{grid-template-columns:1fr}.grid>:deep(.wide){grid-column:auto}}
.nothing{display:flex;flex-direction:column;align-items:flex-start;gap:12px;padding:64px 0;color:var(--muted)}
.nothing p{margin:0}
.nothing-title{color:var(--ink);font:700 clamp(26px,4vw,40px)/1.1 var(--display);letter-spacing:-.04em}
.nothing .pill{margin-top:8px}
.site-foot{display:flex;align-items:center;gap:16px;margin-top:120px;padding:32px 0 8px;border-top:1px solid var(--line);color:var(--muted);font-size:14px}
.site-foot img{border-radius:50%;flex:none}
.site-foot b{display:block;color:var(--ink);font:700 18px/1.2 var(--display);letter-spacing:-.005em;margin-bottom:4px}
.site-foot p{margin:0}
.up{margin-left:auto;color:var(--ink2);text-decoration:none;padding:10px 16px;border-radius:6px;box-shadow:inset 0 0 0 1px var(--line);transition:background .3s var(--ease)}
.up:hover{background:rgba(255,255,255,.06)}
.cart-fab{position:fixed;z-index:30;left:50%;transform:translateX(-50%);bottom:calc(14px + env(safe-area-inset-bottom));display:flex;align-items:center;gap:12px;width:min(440px,calc(100% - 24px));height:62px;padding:0 8px 0 8px;border:0;border-radius:6px;background:var(--leaf-grad);color:var(--leaf-ink);font-weight:600;box-shadow:0 20px 40px -16px rgba(0,0,0,.9)}
.cart-fab .badge{display:grid;place-items:center;min-width:46px;height:46px;border-radius:50%;border-radius:4px;background:var(--leaf-ink);color:var(--leaf);font-size:15px}
.cart-fab .lbl{flex:1;text-align:left;font-size:16px}
.cart-fab b{font-size:18px;font-weight:600}
.cart-fab .ico{display:grid;place-items:center;width:40px;height:46px}
.cart-fab .ico svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.pop-enter-active,.pop-leave-active{transition:transform .5s var(--ease),opacity .3s}
.pop-enter-from,.pop-leave-to{opacity:0;transform:translate(-50%,30px)}
@media (min-width:768px){.cart-fab{display:none!important}}
@media (max-width:767px){
  .nav-wrap{padding:0 16px}
  .nav{height:60px;gap:10px}
  .brand{padding-right:0}
  .brand span{display:none}
  .search{height:42px;padding:0 12px}
  .search svg{display:none}
  .cart-btn{width:42px;height:42px;padding:0;justify-content:center}
  .cart-btn .cb-label{display:none}
  .chips{top:61px}
  .cat{padding-top:44px;scroll-margin-top:130px}
  .site-foot{margin-top:80px}
}
</style>
