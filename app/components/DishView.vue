<script setup lang="ts">
import type {Dish} from '~~/shared/types'
const dish=defineModel<Dish|null>({default:null})
defineProps<{category?:string}>()
const {add,dec,qtyOf}=useCart()
const vi=ref(0)
const v=computed(()=>dish.value?dish.value.variants[vi.value]||dish.value.variants[0]:undefined)
const qty=computed(()=>dish.value&&v.value?qtyOf(dish.value,v.value):0)
const off=computed(()=>dish.value?.available===false)
watch(dish,(d,o)=>{
  if(d&&d!==o)vi.value=0
  if(import.meta.client)document.documentElement.style.overflow=d?'hidden':''
})
const close=()=>{dish.value=null}
const onKey=(e:KeyboardEvent)=>{if(e.key==='Escape'&&dish.value)close()}
onMounted(()=>window.addEventListener('keydown',onKey))
onBeforeUnmount(()=>window.removeEventListener('keydown',onKey))
</script>

<template>
  <Teleport to="body">
    <Transition name="fade"><div v-if="dish" class="scrim" @click="close"/></Transition>
    <Transition name="dv">
      <div v-if="dish" class="dv" role="dialog" aria-modal="true" :aria-label="dish.name">
        <div class="shell box">
          <div class="core in">
            <div class="media">
              <img v-if="dish.image" :src="dish.image" :alt="dish.name" width="640" height="480">
              <span v-else class="nophoto">{{dish.name.slice(0,1)}}</span>
              <button type="button" class="x" @click="close" aria-label="Закрыть">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>
              </button>
            </div>
            <div class="info">
              <span v-if="category" class="tag">{{category}}</span>
              <h2>{{dish.name}}</h2>
              <p v-if="dish.en" class="en">{{dish.en}}</p>
              <div v-if="dish.composition" class="block">
                <span class="lbl">Состав</span>
                <p>{{dish.composition}}</p>
              </div>
              <div v-if="dish.variants.length>1" class="block">
                <span class="lbl">Размер</span>
                <div class="sizes" role="radiogroup" :aria-label="'Размер: '+dish.name">
                  <button v-for="(o,i) in dish.variants" :key="o.label" type="button" role="radio" :aria-checked="i===vi" :class="{on:i===vi}" @click="vi=i">
                    <span>{{o.label}}</span><b class="num">{{o.price}} с</b>
                  </button>
                </div>
              </div>
              <div class="act">
                <div class="price">
                  <b class="num">{{v?.price}}<small>с</small></b>
                  <span v-if="dish.variants.length===1&&v?.label">{{v.label}}</span>
                </div>
                <div v-if="qty" class="stepper">
                  <button type="button" @click="v&&dec(dish.id+'|'+v.label)" aria-label="Убрать одну"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"/></svg></button>
                  <span class="num">{{qty}}</span>
                  <button type="button" @click="v&&add(dish,v)" aria-label="Добавить ещё"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button>
                </div>
                <button v-else type="button" class="pill pill-light" :disabled="off" @click="v&&add(dish,v)">
                  {{off?'Закончилось':'В заказ'}}
                  <span class="ico"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.scrim{position:fixed;inset:0;z-index:40;background:rgba(5,6,8,.7);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)}
.dv{position:fixed;z-index:50;inset:0;display:grid;place-items:center;padding:24px;pointer-events:none}
.box{width:min(940px,100%);max-height:calc(100dvh - 48px);border-radius:32px;background:rgba(30,34,39,.6);pointer-events:auto}
.in{display:grid;grid-template-columns:1.1fr 1fr;max-height:calc(100dvh - 60px);border-radius:26px}
.media{position:relative;min-height:100%;background:var(--surface-2)}
.media img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.nophoto{position:absolute;inset:0;display:grid;place-items:center;font:700 96px/1 var(--display);color:var(--surface-3)}
.x{position:absolute;top:14px;left:14px;display:grid;place-items:center;width:42px;height:42px;border:0;border-radius:50%;background:rgba(15,17,20,.7);color:var(--ink);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);transition:background .2s,transform .3s var(--ease)}
.x:hover{background:rgba(15,17,20,.9);transform:rotate(90deg)}
svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round}
.info{display:flex;flex-direction:column;gap:6px;padding:36px 34px 30px;overflow-y:auto}
.tag{align-self:flex-start;display:inline-flex;align-items:center;height:28px;padding:0 12px;border-radius:999px;background:var(--leaf-soft);color:var(--leaf);font:600 12px/1 var(--body);box-shadow:inset 0 0 0 1px rgba(214,180,106,.25)}
h2{margin:14px 0 0;font:700 clamp(26px,3vw,36px)/1.05 var(--display);letter-spacing:-.035em;text-wrap:balance}
.en{margin:6px 0 0;color:var(--muted);font-size:14px}
.block{margin-top:22px;display:flex;flex-direction:column;gap:8px}
.lbl{font-size:12.5px;font-weight:600;color:var(--muted)}
.block p{margin:0;color:var(--ink2);font-size:15.5px;line-height:1.6}
.sizes{display:flex;flex-direction:column;gap:6px}
.sizes button{display:flex;align-items:center;justify-content:space-between;height:48px;padding:0 16px;border:0;border-radius:14px;background:rgba(255,255,255,.04);color:var(--ink2);box-shadow:inset 0 0 0 1px var(--line);font-size:15px;transition:background .25s var(--ease),color .25s,box-shadow .25s}
.sizes button:hover{background:rgba(255,255,255,.07)}
.sizes button.on{background:rgba(214,180,106,.1);color:var(--ink);box-shadow:inset 0 0 0 1.5px var(--leaf)}
.sizes b{font-weight:600;font-size:14px}
.act{display:flex;align-items:center;justify-content:space-between;gap:16px;margin-top:auto;padding-top:28px}
.price{display:flex;flex-direction:column;gap:6px;line-height:1}
.price b{font-size:32px;font-weight:600}
.price small{margin-left:4px;font:500 15px/1 var(--body);color:var(--muted)}
.price span{font-size:13px;color:var(--muted)}
.stepper{display:flex;align-items:center;height:52px;padding:0 4px;border-radius:999px;background:var(--leaf);color:var(--leaf-ink)}
.stepper button{display:grid;place-items:center;width:44px;height:44px;border:0;border-radius:50%;background:transparent;color:inherit}
.stepper button:hover{background:rgba(0,0,0,.1)}
.stepper span{min-width:26px;text-align:center;font-size:16px;font-weight:600}
.fade-enter-active,.fade-leave-active{transition:opacity .3s var(--ease)}
.fade-enter-from,.fade-leave-to{opacity:0}
.dv-enter-active{transition:opacity .35s var(--ease),transform .5s var(--ease)}
.dv-leave-active{transition:opacity .2s,transform .25s var(--ease)}
.dv-enter-from{opacity:0;transform:translateY(24px) scale(.97)}
.dv-leave-to{opacity:0;transform:scale(.98)}
@media (max-width:767px){
  .dv{place-items:end center;padding:0}
  .box{width:100%;max-height:94dvh;border-radius:28px 28px 0 0;padding:5px 5px 0}
  .in{grid-template-columns:1fr;max-height:calc(94dvh - 5px);overflow-y:auto;border-radius:23px 23px 0 0}
  .media{aspect-ratio:4/3;min-height:0}
  .x{left:auto;right:14px}
  .info{overflow:visible;padding:22px 20px calc(20px + env(safe-area-inset-bottom))}
  .dv-enter-from,.dv-leave-to{transform:translateY(100%)}
}
</style>
