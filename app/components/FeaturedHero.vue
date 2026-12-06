<script setup lang="ts">
import type {Dish} from '~~/shared/types'
const props=defineProps<{items:Dish[];titles:Record<string,string>}>()
const emit=defineEmits<{open:[dish:Dish]}>()
const {add,qtyOf}=useCart()
const idx=ref(0)
const paused=ref(false)
const cur=computed(()=>props.items[idx.value]||props.items[0])
const v=computed(()=>cur.value?.variants[0])
const qty=computed(()=>cur.value&&v.value?qtyOf(cur.value,v.value):0)
const DUR=7000
let t:ReturnType<typeof setTimeout>|undefined
function schedule(){
  clearTimeout(t)
  if(paused.value||props.items.length<2||matchMedia('(prefers-reduced-motion: reduce)').matches)return
  t=setTimeout(()=>{idx.value=(idx.value+1)%props.items.length},DUR)
}
watch([idx,paused],schedule)
onMounted(schedule)
onBeforeUnmount(()=>clearTimeout(t))
</script>

<template>
  <section v-if="cur" class="hero shell" @mouseenter="paused=true" @mouseleave="paused=false" aria-roledescription="карусель" aria-label="Рекомендуем сегодня">
    <div class="core stage">
      <div class="ambient" aria-hidden="true">
        <TransitionGroup name="xf">
          <img v-for="(d,i) in items" v-show="i===idx" :key="d.id" :src="d.image" alt="" width="64" height="48">
        </TransitionGroup>
      </div>
      <div class="glow" aria-hidden="true"/>

      <div class="copy">
        <Transition name="copy" mode="out-in">
          <div :key="cur.id">
            <span class="tag">{{titles[cur.category]}}</span>
            <h2>{{cur.name}}</h2>
            <p v-if="cur.composition" class="comp">{{cur.composition}}</p>
            <div class="cta">
              <button type="button" class="pill pill-light" :disabled="cur.available===false" @click="v&&add(cur,v)">
                {{qty?'Ещё одну':'В заказ'}}
                <span class="ico"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></span>
              </button>
              <div class="price">
                <b class="num">{{v?.price}}<small>с</small></b>
                <span v-if="qty">В заказе: {{qty}}</span>
                <span v-else-if="v?.label">{{v.label}}</span>
              </div>
            </div>
          </div>
        </Transition>
      </div>

      <button type="button" class="plate" @click="emit('open',cur)" :aria-label="'Подробнее: '+cur.name">
        <TransitionGroup name="plate">
          <img v-for="(d,i) in items" v-show="i===idx" :key="d.id" :src="d.image" :alt="d.name" width="640" height="480" :loading="i===0?'eager':'lazy'" :fetchpriority="i===0?'high':'auto'" decoding="async">
        </TransitionGroup>
      </button>

      <ol class="strip">
        <li v-for="(d,i) in items" :key="d.id">
          <button type="button" :class="{on:i===idx}" @click="idx=i" :aria-label="d.name" :aria-current="i===idx">
            <img :src="d.image" alt="" width="64" height="48" loading="lazy" decoding="async">
            <span class="nm">{{d.name}}</span>
            <i class="bar"><i :class="{run:i===idx&&!paused}" :style="{'--dur':DUR+'ms'}"/></i>
          </button>
        </li>
      </ol>
    </div>
  </section>
</template>

<style scoped>
.hero{margin-top:22px;border-radius:6px}
.stage{position:relative;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.05fr);grid-template-rows:1fr auto;gap:0 40px;min-height:560px;padding:56px 56px 24px;border-radius:6px;isolation:isolate}
.ambient,.glow{display:none}
.ambient{position:absolute;inset:0;z-index:-2;overflow:hidden}
.ambient img{position:absolute;inset:-10%;width:120%;height:120%;object-fit:cover;filter:blur(48px) saturate(1.3);opacity:.5;transform:scale(1.1)}
.glow{position:absolute;inset:0;z-index:-1;background:radial-gradient(70% 90% at 0% 100%,rgba(10,18,32,.96) 30%,rgba(10,18,32,.55) 70%,rgba(10,18,32,.3)),linear-gradient(180deg,rgba(10,18,32,.2),rgba(10,18,32,.75))}
.copy{align-self:center;max-width:520px}
.tag{display:inline-flex;align-items:center;height:28px;padding:0 12px;border-radius:6px;background:var(--leaf-soft);color:var(--leaf);font:600 12px/1 var(--body);box-shadow:inset 0 0 0 1px rgba(201,163,90,.25)}
h2{margin:18px 0 0;font:700 clamp(32px,4.2vw,58px)/1.02 var(--display);letter-spacing:-.005em;text-wrap:balance}
.comp{margin:18px 0 0;max-width:42ch;color:var(--ink2);font-size:16px;line-height:1.55;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.cta{display:flex;align-items:center;gap:24px;margin-top:34px;flex-wrap:wrap}
.price{display:flex;flex-direction:column;gap:6px}
.price b{font-size:32px;font-weight:600;line-height:1}
.price small{margin-left:4px;font:500 15px/1 var(--body);color:var(--muted)}
.price span{font-size:13px;color:var(--muted)}
.plate{position:relative;align-self:center;justify-self:end;width:100%;max-width:600px;aspect-ratio:4/3;padding:0;border:0;border-radius:6px;overflow:hidden;background:var(--surface-2);box-shadow:0 40px 80px -30px rgba(0,0,0,.8),0 0 0 1px rgba(255,255,255,.08),inset 0 1px 0 rgba(255,255,255,.1);cursor:zoom-in;transform:none;transition:transform .7s var(--ease)}
.plate:hover{transform:rotate(0) scale(1.015)}
.plate img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.strip{grid-column:1/-1;list-style:none;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px;margin:40px 0 0;padding:0}
.strip button{display:grid;grid-template-columns:44px minmax(0,1fr);grid-template-rows:auto auto;align-items:center;gap:10px 12px;width:100%;padding:10px;border:0;border-radius:6px;background:rgba(255,255,255,.04);color:var(--muted);text-align:left;transition:background .3s var(--ease),color .3s}
.strip button:hover{background:rgba(255,255,255,.08);color:var(--ink2)}
.strip button.on{background:rgba(255,255,255,.1);color:var(--ink)}
.strip img{width:44px;height:44px;border-radius:6px;object-fit:cover}
.nm{font:500 13px/1.25 var(--body);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.bar{grid-column:1/-1;display:block;height:2px;border-radius:2px;background:rgba(255,255,255,.1);overflow:hidden}
.bar i{display:block;height:100%;background:var(--ink);transform:scaleX(0);transform-origin:left}
.on .bar i{transform:scaleX(1)}
.bar i.run{animation:fill var(--dur) linear}
@keyframes fill{from{transform:scaleX(0)}to{transform:scaleX(1)}}
.xf-enter-active,.xf-leave-active{transition:opacity 1s var(--ease)}
.xf-enter-from,.xf-leave-to{opacity:0}
.plate-enter-active{transition:opacity .7s var(--ease),transform 1s var(--ease)}
.plate-leave-active{transition:opacity .5s var(--ease)}
.plate-enter-from{opacity:0;transform:scale(1.06)}
.plate-leave-to{opacity:0}
.copy-enter-active{transition:opacity .5s var(--ease),transform .6s var(--ease),filter .5s var(--ease)}
.copy-leave-active{transition:opacity .2s,filter .2s}
.copy-enter-from{opacity:0;transform:translateY(14px);filter:blur(6px)}
.copy-leave-to{opacity:0;filter:blur(4px)}
@media (max-width:1100px){
  .stage{padding:40px 36px 20px;gap:0 28px;min-height:0}
  .strip{grid-template-columns:repeat(5,minmax(0,1fr))}
  .nm{display:none}
  .strip button{grid-template-columns:1fr;justify-items:center}
}
@media (max-width:767px){
  .hero{margin-top:14px;border-radius:6px;padding:5px}
  .stage{display:flex;flex-direction:column;padding:12px 12px 14px;border-radius:6px}
  .plate{order:-1;max-width:none;transform:none;border-radius:6px}
  .plate:hover{transform:none}
  .copy{padding:22px 8px 4px}
  h2{margin-top:14px;font-size:30px}
  .comp{font-size:14.5px;margin-top:12px}
  .cta{margin-top:22px;gap:16px;flex-wrap:nowrap}
  .cta .pill{flex:1;justify-content:space-between}
  .strip{gap:6px;margin-top:20px}
  .strip button{padding:6px;border-radius:6px;gap:8px}
  .strip img{width:100%;height:auto;aspect-ratio:1}
}
</style>
