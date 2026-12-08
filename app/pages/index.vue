<script setup lang="ts">
import type {Menu} from '~~/shared/types'
import icInsta from '@phosphor-icons/core/assets/light/instagram-logo-light.svg?raw'
const video={src:'/video/hero.mp4',poster:'/video/hero.webp'}
const photos={hero:'',hall:'',kitchen:'',two:'',friends:'',party:''}
const info={address:'',hours:'',phone:'',instagram:'naberezhnaya_dushanbe'}
const {data}=await useFetch<Menu>('/api/menu')
const menu=computed<Menu>(()=>data.value||{currency:'с',categories:[],items:[]})
const picks=computed(()=>{
  const out=[]
  for(const id of ['main','steak','pizza']){
    const d=menu.value.items.find(i=>i.category===id&&i.image&&i.available!==false)
    if(d)out.push(d)
  }
  for(const i of menu.value.items){
    if(out.length>=3)break
    if(i.image&&!out.includes(i))out.push(i)
  }
  return out.slice(0,3)
})
const titles=computed(()=>Object.fromEntries(menu.value.categories.map(c=>[c.id,c.title])))
const occasions=[
  {k:'two',tag:'Для двоих',t:'Романтический ужин',d:'Тихий столик, свечи, заранее продуманное меню и десерт к финалу. Вечер, который хочется повторить.'},
  {k:'friends',tag:'Компания',t:'Вечер с друзьями',d:'Большой стол, шашлык и пицца на всех, напитки и разговоры до позднего вечера.'},
  {k:'party',tag:'Праздник',t:'Банкеты и торжества',d:'Дни рождения, юбилеи и семейные праздники. Поможем с меню и рассадкой гостей.'}
]
const site=(useRuntimeConfig().public.siteUrl as string||useRequestURL().origin).replace(/\/$/,'')
const title='Набережная — ресторан, меню и заказ онлайн'
const description='Ресторан «Набережная»: авторская подача, тёплая атмосфера и заказ онлайн с доставкой.'
useSeoMeta({title,description,ogTitle:title,ogDescription:description,ogType:'website',ogLocale:'ru_RU',ogSiteName:'Набережная',ogUrl:site+'/',ogImage:site+'/og.jpg',twitterCard:'summary_large_image'})
useHead({link:[{rel:'canonical',href:site+'/'}]})
</script>

<template>
  <div class="land">
    <header class="top">
      <div class="top-in">
        <NuxtLink to="/" class="brand" aria-label="Набережная">
          <img src="/logo.png" alt="" width="44" height="44">
          <span>Набережная</span>
        </NuxtLink>
        <nav class="links" aria-label="Разделы">
          <a href="#mood">Атмосфера</a>
          <a href="#kitchen">Кухня</a>
          <a href="#occasions">Поводы</a>
          <a v-if="info.address" href="#visit">Как добраться</a>
        </nav>
        <NuxtLink to="/menu" class="pill pill-leaf sm">Заказать</NuxtLink>
      </div>
    </header>

    <section class="hero">
      <div class="hero-media">
        <video v-if="video.src" :src="video.src" :poster="video.poster" autoplay muted loop playsinline preload="auto" aria-hidden="true"/>
        <img v-else-if="photos.hero" :src="photos.hero" alt="Ресторан «Набережная»" fetchpriority="high">
        <div v-else class="slot"><span>Фото ресторана</span></div>
      </div>
      <div class="hero-in">
        <p v-reveal class="kicker">Ресторан</p>
        <h1 v-reveal="80">Набережная</h1>
        <p v-reveal="140" class="tagline">Вкус, к которому возвращаются</p>
        <p v-reveal="200" class="meta">Кухня ресторана<i/>Заказ онлайн<template v-if="info.hours"><i/>{{info.hours}}</template></p>
        <div v-reveal="260" class="hero-cta">
          <NuxtLink to="/menu" class="pill pill-leaf">Заказать<span class="ico"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></span></NuxtLink>
          <NuxtLink to="/menu" class="pill pill-light">Меню</NuxtLink>
        </div>
      </div>
    </section>

    <div class="wrap">
      <section id="mood" class="mood">
        <div v-reveal class="mood-text">
          <p class="eyebrow">Атмосфера</p>
          <h2>Место, где время замедляется</h2>
          <p>«Набережная» — ресторан для неспешных вечеров. Мягкий свет, спокойная музыка и столики, за которыми удобно говорить, а не перекрикивать зал.</p>
          <p>Сюда приходят поужинать вдвоём, собраться с друзьями после работы или отметить важный день — и каждый раз уходят с желанием вернуться.</p>
          <dl v-if="info.hours||info.address" class="facts">
            <div v-if="info.hours"><dt>Часы</dt><dd>{{info.hours}}</dd></div>
            <div v-if="info.address"><dt>Адрес</dt><dd>{{info.address}}</dd></div>
          </dl>
        </div>
        <div v-reveal="120" class="mood-media">
          <img v-if="photos.hall" :src="photos.hall" alt="Зал ресторана" loading="lazy">
          <div v-else class="slot"><span>Фото зала</span></div>
        </div>
      </section>

      <section class="quote">
        <h2 v-reveal>Тёплый свет вместо лишнего декора</h2>
        <p v-reveal="100">Вечером зал освещён мягко и приглушённо. Сдержанный интерьер, тёплые тона и тишина на уровне разговора — всё, чтобы главным оставались еда и люди рядом.</p>
      </section>

      <section id="kitchen" class="kitchen">
        <div class="kitchen-head">
          <div v-reveal class="kh-text">
            <p class="eyebrow">Кухня</p>
            <h2>Кухня, которую хочется заказать снова</h2>
            <p>Свежие салаты и наваристые супы, шашлык и стейки с гриля, паста, пицца и роллы. Аккуратная подача, честные порции и напитки к любому столу. У каждого блюда в меню — фото, состав и вес.</p>
            <NuxtLink to="/menu" class="pill pill-light">Смотреть меню<span class="ico"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></span></NuxtLink>
          </div>
          <div v-reveal="120" class="kh-media">
            <img v-if="photos.kitchen" :src="photos.kitchen" alt="Кухня ресторана" loading="lazy">
            <div v-else class="slot"><span>Фото кухни</span></div>
          </div>
        </div>
        <div class="picks">
          <NuxtLink v-for="(d,i) in picks" :key="d.id" v-reveal="i*90" :to="'/menu#cat-'+d.category" class="pick">
            <span class="pic"><img :src="d.image" :alt="d.name" width="640" height="480" loading="lazy"></span>
            <span class="cat">{{titles[d.category]}}</span>
            <span class="pick-row"><b>{{d.name}}</b><i class="num">{{d.variants[0]?.price}} с</i></span>
            <small v-if="d.composition">{{d.composition}}</small>
          </NuxtLink>
        </div>
      </section>

      <section id="occasions" class="occ">
        <header v-reveal class="sec-head">
          <p class="eyebrow">Поводы</p>
          <h2>Для любого вечера</h2>
        </header>
        <div class="occ-grid">
          <article v-for="(o,i) in occasions" :key="o.k" v-reveal="i*90" class="oc">
            <div class="oc-media">
              <img v-if="photos[o.k as keyof typeof photos]" :src="photos[o.k as keyof typeof photos]" :alt="o.t" loading="lazy">
              <div v-else class="slot"><span>Фото</span></div>
            </div>
            <span class="tag">{{o.tag}}</span>
            <h3>{{o.t}}</h3>
            <p>{{o.d}}</p>
          </article>
        </div>
      </section>

      <section class="order">
        <div v-reveal class="order-in">
          <p class="eyebrow">Заказ</p>
          <h2>Ваш стол уже ждёт</h2>
          <p>Соберите заказ в меню — привезём его по вашему адресу. Без звонков и ожидания.</p>
          <NuxtLink to="/menu" class="pill pill-leaf">Перейти к заказу<span class="ico"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></span></NuxtLink>
        </div>
      </section>

      <section v-if="info.address||info.phone" id="visit" class="visit">
        <div v-reveal class="visit-in">
          <p class="eyebrow">Как добраться</p>
          <h2>Ждём вас</h2>
          <dl class="vlist">
            <div v-if="info.address"><dt>Адрес</dt><dd>{{info.address}}</dd></div>
            <div v-if="info.hours"><dt>Часы</dt><dd>{{info.hours}}</dd></div>
            <div v-if="info.phone"><dt>Телефон</dt><dd><a :href="'tel:'+info.phone.replace(/[^+\d]/g,'')">{{info.phone}}</a></dd></div>
          </dl>
        </div>
      </section>
    </div>

    <footer class="foot">
      <div class="foot-in">
        <span class="fb"><img src="/logo.png" alt="" width="36" height="36">Набережная</span>
        <span class="fr"><a v-if="info.instagram" :href="'https://instagram.com/'+info.instagram" target="_blank" rel="noopener" class="insta" aria-label="Instagram" v-html="icInsta"/>{{info.address||'Цены в сомони'}}</span>
      </div>
    </footer>
  </div>
</template>

<style scoped>
.top{position:sticky;top:0;z-index:30;background:var(--bg);border-bottom:1px solid rgba(201,163,90,.22)}
.top-in{max-width:1320px;margin:0 auto;height:72px;padding:0 max(20px,env(safe-area-inset-left));display:flex;align-items:center;gap:32px}
.brand{display:flex;align-items:center;gap:12px;color:var(--ink);text-decoration:none}
.brand img{border-radius:50%;box-shadow:0 0 0 1px rgba(201,163,90,.5)}
.brand span{font:italic 600 24px/1 var(--display)}
.links{display:flex;align-items:center;gap:28px;margin-left:auto}
.links a{color:var(--ink2);text-decoration:none;font-size:14.5px;transition:color .2s}
.links a:hover{color:var(--leaf)}
.pill{text-decoration:none}
.pill.sm{height:44px;padding:0 20px;font-size:14px}
.ico svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.slot{position:absolute;inset:0;display:grid;place-items:center;background:repeating-linear-gradient(135deg,rgba(201,163,90,.05) 0 1px,transparent 1px 22px),var(--surface)}
.slot span{padding:8px 14px;border:1px dashed rgba(201,163,90,.4);border-radius:4px;color:var(--muted);font-size:13px}
.eyebrow{margin:0 0 16px;color:var(--leaf);font:italic 500 22px/1 var(--display)}
.hero{position:relative;min-height:calc(100dvh - 73px);display:grid;place-items:center;overflow:hidden;isolation:isolate}
.hero-media{position:absolute;inset:0;z-index:-1}
.hero-media img,.hero-media video{width:100%;height:100%;object-fit:cover}
@media(prefers-reduced-motion:reduce){.hero-media video{display:none}.hero-media{background:url(/video/hero.webp) center/cover}}
.hero-media::after{content:'';position:absolute;inset:0;background:radial-gradient(70% 60% at 50% 55%,rgba(10,18,32,.55),rgba(10,18,32,.7)),linear-gradient(180deg,rgba(10,18,32,.15) 60%,var(--bg))}
.hero-media .slot span{position:absolute;right:24px;bottom:24px;z-index:1}
.hero-in{display:flex;flex-direction:column;align-items:center;text-align:center;padding:64px 20px}
.kicker{margin:0;color:var(--leaf);font-size:14px;font-weight:600;letter-spacing:.08em}
h1{margin:18px 0 0;font:600 clamp(64px,11vw,168px)/.9 var(--display);letter-spacing:-.02em}
.tagline{margin:18px 0 0;color:var(--leaf);font:italic 500 clamp(24px,2.8vw,36px)/1.2 var(--display)}
.meta{display:flex;align-items:center;gap:14px;flex-wrap:wrap;justify-content:center;margin:22px 0 0;color:var(--ink2);font-size:15px}
.meta i{width:4px;height:4px;border-radius:50%;background:var(--leaf-grad)}
.hero-cta{display:flex;gap:12px;flex-wrap:wrap;justify-content:center;margin-top:40px}
.wrap{max-width:1320px;margin:0 auto;padding:0 max(20px,env(safe-area-inset-left))}
h2{margin:0;font:600 clamp(38px,4.6vw,64px)/1.05 var(--display);text-wrap:balance}
.mood,.kitchen-head{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:72px;align-items:center}
.mood{padding-top:140px}
.mood p:not(.eyebrow),.kh-text p:not(.eyebrow){max-width:48ch;margin:22px 0 0;color:var(--ink2);font-size:16.5px;line-height:1.75}
.mood-media,.kh-media{position:relative;aspect-ratio:4/5;border-radius:6px;overflow:hidden;box-shadow:0 0 0 1px rgba(201,163,90,.25)}
.mood-media img,.kh-media img,.oc-media img{width:100%;height:100%;object-fit:cover}
.facts{display:flex;gap:40px;margin:36px 0 0;padding-top:24px;border-top:1px solid rgba(201,163,90,.25)}
.facts dt,.vlist dt{color:var(--muted);font-size:13px}
.facts dd,.vlist dd{margin:6px 0 0;font:600 20px/1.2 var(--display)}
.quote{max-width:900px;margin:0 auto;padding:160px 0 0;text-align:center}
.quote h2{font-style:italic;font-weight:500}
.quote p{max-width:56ch;margin:24px auto 0;color:var(--ink2);font-size:17px;line-height:1.75}
.kitchen{padding-top:160px}
.kh-media{order:-1}
.kh-text .pill{margin-top:32px}
.picks{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:24px;margin-top:72px}
.pick{display:flex;flex-direction:column;gap:8px;color:var(--ink);text-decoration:none}
.pick .pic{display:block;aspect-ratio:4/3;border-radius:6px;overflow:hidden;margin-bottom:8px;box-shadow:0 0 0 1px rgba(201,163,90,.18)}
.pick img{width:100%;height:100%;object-fit:cover;transition:transform .9s var(--ease)}
.pick:hover img{transform:scale(1.05)}
.cat{color:var(--leaf);font:italic 500 17px/1 var(--display)}
.pick-row{display:flex;align-items:baseline;justify-content:space-between;gap:12px}
.pick b{font:600 24px/1.15 var(--display)}
.pick i{flex:none;font-style:normal;font-weight:600;color:var(--leaf)}
.pick small{color:var(--muted);font-size:13.5px}
.occ{padding-top:160px}
.sec-head{margin-bottom:48px}
.occ-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:28px}
.oc-media{position:relative;aspect-ratio:3/4;border-radius:6px;overflow:hidden;margin-bottom:22px;box-shadow:0 0 0 1px rgba(201,163,90,.2)}
.tag{color:var(--leaf);font-size:13px;font-weight:600;letter-spacing:.04em}
.oc h3{margin:8px 0 0;font:600 30px/1.1 var(--display)}
.oc p{margin:12px 0 0;color:var(--ink2);font-size:15.5px;line-height:1.7}
.order{padding-top:160px}
.order-in{display:flex;flex-direction:column;align-items:center;text-align:center;padding:96px 24px;border-block:1px solid rgba(201,163,90,.3);background:radial-gradient(60% 100% at 50% 0%,rgba(201,163,90,.08),transparent 70%)}
.order-in p:not(.eyebrow){max-width:44ch;margin:20px 0 36px;color:var(--ink2);font-size:16.5px;line-height:1.65}
.visit{padding-top:140px}
.visit-in{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.4fr);gap:48px;align-items:start}
.visit-in .eyebrow{grid-column:1/-1;margin-bottom:-24px}
.vlist{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:28px 40px;margin:0}
.vlist a{color:var(--ink);text-decoration:none;border-bottom:1px solid rgba(201,163,90,.5)}
.foot{margin-top:120px;border-top:1px solid var(--line)}
.foot-in{max-width:1320px;margin:0 auto;padding:28px max(20px,env(safe-area-inset-left));display:flex;align-items:center;justify-content:space-between;gap:20px;color:var(--muted);font-size:13px}
.fb{display:flex;align-items:center;gap:10px;font:italic 600 20px/1 var(--display);color:var(--ink)}
.fb img{border-radius:50%}
.insta{display:grid;place-items:center;width:40px;height:40px;border-radius:50%;color:var(--leaf);box-shadow:inset 0 0 0 1px rgba(201,163,90,.35);transition:background .2s,color .2s}
.insta:hover{background:var(--leaf-grad);color:var(--leaf-ink)}
.insta :deep(svg){width:22px;height:22px;fill:currentColor}
.fr{display:flex;align-items:center;gap:16px}
@media (max-width:1023px){
  .mood,.kitchen-head,.visit-in{grid-template-columns:1fr;gap:40px}
  .mood{padding-top:100px}
  .mood-media,.kh-media{aspect-ratio:16/10}
  .kh-media{order:0}
  .picks,.occ-grid{grid-template-columns:1fr 1fr}
  .links{gap:20px}
}
@media (max-width:767px){
  .top-in{height:60px;padding:0 16px}
  .links{display:none}
  .pill.sm{margin-left:auto}
  .brand span{font-size:21px}
  .hero{min-height:calc(100dvh - 61px)}
  .hero-media video{object-position:22% center}
  h1{font-size:clamp(54px,16vw,80px)}
  .hero-cta{flex-direction:column;align-items:stretch;width:100%;max-width:320px}
  .hero-cta .pill{justify-content:center}
  .quote,.kitchen,.occ,.order{padding-top:100px}
  .picks,.occ-grid,.vlist{grid-template-columns:1fr}
  .picks{margin-top:48px}
  .order-in{padding:64px 8px}
  .foot{margin-top:80px}
}
</style>
