<script setup lang="ts">
import type {Dish} from '~~/shared/types'
const props=defineProps<{dish:Dish;eager?:boolean;wide?:boolean;row?:boolean}>()
const emit=defineEmits<{open:[dish:Dish]}>()
const {add,dec,qtyOf}=useCart()
const vi=ref(0)
const v=computed(()=>props.dish.variants[vi.value]!)
const qty=computed(()=>qtyOf(props.dish,v.value))
const key=computed(()=>props.dish.id+'|'+v.value.label)
const off=computed(()=>props.dish.available===false)
</script>

<template>
  <article class="card" :class="{picked:qty,off,wide,row}">
    <button type="button" class="shell frame" @click="emit('open',dish)" :aria-label="'Подробнее: '+dish.name">
      <span class="core pic">
        <img v-if="dish.image" :src="dish.image" :alt="dish.name" width="640" height="480" :loading="eager?'eager':'lazy'" :fetchpriority="eager?'high':'auto'" decoding="async">
        <span v-else class="nophoto">{{dish.name.slice(0,1)}}</span>
        <span v-if="off" class="soldout">Закончилось</span>      </span>
    </button>
    <div class="body">
      <h3><button type="button" @click="emit('open',dish)">{{dish.name}}</button></h3>
      <p v-if="dish.composition" class="comp">{{dish.composition}}</p>
      <div v-if="dish.variants.length>1" class="sizes" role="radiogroup" :aria-label="'Размер: '+dish.name">
        <button v-for="(o,i) in dish.variants" :key="o.label" type="button" role="radio" :aria-checked="i===vi" :class="{on:i===vi}" @click="vi=i">{{o.label}}</button>
      </div>
      <div class="foot">
        <div class="price">
          <b class="num">{{v.price}}<small>с</small></b>
          <span v-if="dish.variants.length===1&&v.label">{{v.label}}</span>
        </div>
        <Transition name="swap" mode="out-in">
          <button v-if="!qty" key="a" type="button" class="add" :disabled="off" @click="add(dish,v)" :aria-label="'Добавить: '+dish.name">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>
          </button>
          <div v-else key="s" class="stepper">
            <button type="button" @click="dec(key)" aria-label="Убрать одну"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"/></svg></button>
            <Transition name="tick" mode="out-in"><span :key="qty" class="num" aria-live="polite">{{qty}}</span></Transition>
            <button type="button" @click="add(dish,v)" aria-label="Добавить ещё"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button>
          </div>
        </Transition>
      </div>
    </div>
  </article>
</template>

<style scoped>
.card{display:flex;flex-direction:column;gap:16px;min-width:0}
.frame{display:block;width:100%;border:0;cursor:zoom-in;padding:0;background:none;transition:box-shadow .4s var(--ease),transform .5s var(--ease)}
@media (hover:hover){.card:hover .frame{transform:translateY(-4px);box-shadow:0 0 0 1px rgba(201,163,90,.45),0 30px 50px -30px rgba(0,0,0,.9)}}
.card.picked .frame{box-shadow:0 0 0 1px rgba(201,163,90,.7)}
.pic{position:relative;display:block;aspect-ratio:4/3}
.wide .frame{flex:1;display:flex}
.wide .pic{flex:1;aspect-ratio:auto;min-height:300px}
@media (max-width:767px){.wide .pic{aspect-ratio:16/10;min-height:0}}
.pic img{width:100%;height:100%;object-fit:cover;transition:transform .9s var(--ease);backface-visibility:hidden}
@media (hover:hover){.card:hover .pic img{transform:scale(1.05)}}
.card.off .pic img{filter:grayscale(1) brightness(.5)}
.card.off h3,.card.off .price{opacity:.5}
.nophoto{position:absolute;inset:0;display:grid;place-items:center;background:linear-gradient(135deg,var(--surface-2),var(--surface));font:700 56px/1 var(--display);color:var(--surface-3)}
.soldout,.hit{position:absolute;top:12px;left:12px;height:28px;display:inline-flex;align-items:center;padding:0 12px;border-radius:6px;font:600 12px/1 var(--body)}
.soldout{background:rgba(10,18,32,.85);color:var(--ink2)}
.hit{background:rgba(10,18,32,.78);color:var(--leaf);box-shadow:inset 0 0 0 1px rgba(201,163,90,.3)}
.body{display:flex;flex-direction:column;gap:6px;flex:1;padding:0 6px}
h3{margin:0;font:600 16.5px/1.3 var(--body);letter-spacing:-.01em;text-wrap:balance}
h3 button{padding:0;border:0;background:none;text-align:left;font:inherit;color:inherit}
.wide h3{font:700 clamp(20px,2.2vw,26px)/1.15 var(--display);letter-spacing:-.005em}
.comp{margin:0;color:var(--muted);font-size:13.5px;line-height:1.5;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.wide .comp{font-size:15px;color:var(--ink2);max-width:52ch}
.sizes{display:flex;gap:6px;flex-wrap:wrap;margin-top:6px}
.sizes button{height:30px;padding:0 12px;border:0;border-radius:6px;background:rgba(255,255,255,.05);color:var(--ink2);font-size:13px;box-shadow:inset 0 0 0 1px var(--line);transition:background .25s var(--ease),color .25s}
.sizes button:hover{background:rgba(255,255,255,.09)}
.sizes button.on{background:var(--ink);color:#0a1220;box-shadow:none}
.foot{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:auto;padding-top:10px}
.price{display:flex;flex-direction:column;gap:5px;line-height:1}
.price b{font-size:20px;font-weight:600}
.wide .price b{font-size:26px}
.price small{margin-left:3px;font:500 13px/1 var(--body);color:var(--muted)}
.price span{font-size:12px;color:var(--muted)}
svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round}
.add{display:grid;place-items:center;width:44px;height:44px;border:0;border-radius:50%;background:rgba(255,255,255,.07);color:var(--ink);box-shadow:inset 0 0 0 1px var(--line);transition:background .3s var(--ease),color .3s,transform .3s var(--ease)}
.add:hover{background:var(--ink);color:#0a1220;transform:rotate(90deg)}
.add:active{transform:scale(.92)}
.add:disabled{opacity:.35;cursor:not-allowed;transform:none}
.add:disabled:hover{background:rgba(255,255,255,.07);color:var(--ink)}
.stepper{display:flex;align-items:center;height:44px;padding:0 3px;border-radius:6px;background:var(--leaf-grad);color:var(--leaf-ink)}
.stepper button{display:grid;place-items:center;width:38px;height:38px;border:0;border-radius:50%;background:transparent;color:inherit;transition:background .2s}
.stepper button:hover{background:rgba(0,0,0,.1)}
.stepper button:active{transform:scale(.9)}
.stepper span{min-width:18px;text-align:center;font-size:14px;font-weight:600}
.swap-enter-active,.swap-leave-active{transition:opacity .2s,transform .3s var(--ease)}
.swap-enter-from,.swap-leave-to{opacity:0;transform:scale(.85)}
.tick-enter-active{transition:opacity .2s,transform .3s var(--ease)}
.tick-leave-active{transition:opacity .1s}
.tick-enter-from{opacity:0;transform:translateY(-6px)}
.tick-leave-to{opacity:0}
.row{flex-direction:row;align-items:flex-start;gap:18px;padding:18px 0;border-bottom:1px solid var(--line)}
.row .frame{flex:none;width:92px}
.row .pic{aspect-ratio:1}
.row:hover .frame{transform:none}
.row .body{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:baseline;column-gap:14px;row-gap:4px;padding:0}
.row h3{display:flex;align-items:baseline;font-size:16.5px}
.row h3::after{content:"";flex:1;min-width:16px;margin-left:10px;border-bottom:1px dotted rgba(201,163,90,.45);transform:translateY(-4px)}
.row .comp,.row .sizes{grid-column:1}
.row .foot{grid-column:2;grid-row:1/span 3;flex-direction:column;align-items:flex-end;gap:10px;margin:0;padding:0}
.row .price{align-items:flex-end}
.row .price b{color:var(--leaf)}
.row .add,.row .stepper{height:36px}
.row .add{width:36px}
.row .stepper button{width:30px;height:30px}
@media (max-width:560px){
  .card{gap:12px}
  .frame{padding:4px;border-radius:6px}
  .frame .pic{border-radius:6px}
  .body{padding:0 4px}
  h3{font-size:14.5px}
  .comp{font-size:12.5px}
  .price b{font-size:17px}
  .wide .price b{font-size:22px}
  .add{width:40px;height:40px}
  .stepper{height:40px}
  .stepper button{width:32px;height:34px}
  .row{gap:14px;padding:14px 0}
  .row .frame{width:76px;padding:0}
  .row h3{font-size:15px}
}
</style>
