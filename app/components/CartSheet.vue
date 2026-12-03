<script setup lang="ts">
import axios from 'axios'
import type {OrderForm} from '~~/shared/types'
const open=defineModel<boolean>({default:false})
const {lines,total,inc,dec,clear}=useCart()
const step=ref<'cart'|'form'|'done'>('cart')
const sending=ref(false)
const error=ref('')
const result=ref<{id:string;total:number;delivered:boolean}|null>(null)
const form=reactive<OrderForm>({name:'',phone:'+992 ',type:'hall',table:'',address:'',comment:''})

onMounted(()=>{
  try{localStorage.removeItem('naberezhnaya-guest')}catch{}
})
watch(open,v=>{
  if(!v&&step.value==='done'){step.value='cart';result.value=null}
  if(import.meta.client)document.documentElement.style.overflow=v?'hidden':''
})

async function submit(){
  error.value=''
  if(!form.name.trim())return error.value='Укажите имя'
  if(form.phone.replace(/\D/g,'').length<9)return error.value='Укажите номер телефона'
  if(form.type==='hall'&&!form.table.trim())return error.value='Укажите номер стола'
  if(form.type==='delivery'&&!form.address.trim())return error.value='Укажите адрес доставки'
  sending.value=true
  try{
    const {data}=await axios.post('/api/order',{items:lines.value.map(l=>({id:l.id,variant:l.variant,qty:l.qty})),form})

    result.value=data
    clear()
    step.value='done'
  }catch(e:any){
    error.value=e?.response?.data?.statusMessage||e?.response?.data?.message||'Не удалось отправить заказ. Проверьте интернет и попробуйте ещё раз.'
  }finally{sending.value=false}
}
const close=()=>{open.value=false}
const onKey=(e:KeyboardEvent)=>{if(e.key==='Escape'&&open.value)close()}
onMounted(()=>window.addEventListener('keydown',onKey))
onBeforeUnmount(()=>window.removeEventListener('keydown',onKey))
</script>


<template>
  <Teleport to="body">
    <Transition name="fade"><div v-if="open" class="scrim" @click="close"/></Transition>
    <Transition name="sheet">
      <aside v-if="open" class="sheet" role="dialog" aria-modal="true" :aria-label="step==='cart'?'Корзина':step==='form'?'Оформление заказа':'Заказ принят'">
        <header class="head">
          <button v-if="step==='form'" type="button" class="icon" @click="step='cart'" aria-label="Назад">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>
          </button>
          <div class="ttl">
            <h2>{{step==='cart'?'Ваш заказ':step==='form'?'Оформление':'Готово'}}</h2>
            <p v-if="step!=='done'&&lines.length">{{step==='cart'?'Проверьте позиции':'Куда и кому принести'}}</p>
          </div>
          <button type="button" class="icon" @click="close" aria-label="Закрыть">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>
          </button>
        </header>

        <div v-if="step==='cart'" class="content">
          <div v-if="!lines.length" class="empty">
            <img src="/logo.png" alt="" width="72" height="72">
            <p class="empty-title">Пока пусто</p>
            <p>Выберите блюда в меню, они появятся здесь.</p>
            <button type="button" class="btn btn-ghost" @click="close">Открыть меню</button>
          </div>
          <TransitionGroup v-else tag="ul" name="row" class="list">
            <li v-for="l in lines" :key="l.key">
              <img :src="l.image" :alt="l.name" width="64" height="64">
              <div class="info">
                <b>{{l.name}}</b>
                <span><template v-if="l.variant">{{l.variant}}, </template><span class="num">{{l.price}}</span> с</span>
              </div>
              <div class="qty">
                <button type="button" @click="dec(l.key)" aria-label="Убрать одну"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"/></svg></button>
                <span class="num">{{l.qty}}</span>
                <button type="button" @click="inc(l.key)" aria-label="Добавить"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button>
              </div>
            </li>
          </TransitionGroup>
        </div>

        <form v-else-if="step==='form'" id="order" class="content form" @submit.prevent="submit" novalidate>
          <div class="seg" role="radiogroup" aria-label="Способ получения">
            <button v-for="t in [['hall','В зале'],['pickup','Самовывоз'],['delivery','Доставка']]" :key="t[0]" type="button" role="radio" :aria-checked="form.type===t[0]" :class="{on:form.type===t[0]}" @click="form.type=t[0] as OrderForm['type']">{{t[1]}}</button>
          </div>
          <label class="field"><span>Имя</span><input v-model="form.name" name="order-name" autocomplete="off" maxlength="60" required></label>
          <label class="field"><span>Телефон</span><input v-model="form.phone" name="order-phone" type="tel" inputmode="tel" autocomplete="off" maxlength="20" required></label>
          <label v-if="form.type==='hall'" class="field"><span>Номер стола</span><input v-model="form.table" name="order-table" inputmode="numeric" autocomplete="off" maxlength="10"></label>
          <label v-if="form.type==='delivery'" class="field"><span>Адрес</span><input v-model="form.address" name="order-address" autocomplete="off" placeholder="Улица, дом, квартира" maxlength="200"></label>
          <label class="field"><span>Комментарий</span><textarea v-model="form.comment" name="order-comment" rows="2" maxlength="300" placeholder="Без лука, приборы на двоих"/></label>
          <p v-if="error" class="err" role="alert">{{error}}</p>
        </form>

        <div v-else class="content done">
          <div class="check"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></div>
          <h3>Заказ №{{result?.id}} принят</h3>
          <p class="sum-line">На сумму <b class="num">{{result?.total}} с</b></p>
          <p class="muted">Мы свяжемся с вами по указанному номеру.</p>
          <button type="button" class="pill pill-light wide" @click="close">Вернуться в меню<span class="ico"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></span></button>
        </div>

        <footer v-if="step!=='done'&&lines.length" class="foot">
          <div class="sum"><span>Итого</span><b class="num">{{total}} с</b></div>
          <button v-if="step==='cart'" type="button" class="pill pill-light wide" @click="step='form'">Оформить заказ<span class="ico"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></span></button>
          <button v-else type="submit" form="order" class="pill pill-leaf wide" :disabled="sending">{{sending?'Отправляем':'Отправить заказ'}}<span class="ico"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></span></button>
        </footer>
      </aside>
    </Transition>
  </Teleport>
</template>

<style scoped>
.scrim{position:fixed;inset:0;z-index:40;background:rgba(5,6,8,.66);backdrop-filter:blur(3px);-webkit-backdrop-filter:blur(3px)}
.sheet{position:fixed;z-index:50;inset:auto 0 0 0;display:flex;flex-direction:column;max-height:92dvh;background:var(--surface);color:var(--ink);border-radius:28px 28px 0 0;padding-bottom:env(safe-area-inset-bottom);box-shadow:0 -20px 60px rgba(0,0,0,.5)}
@media (min-width:768px){.sheet{inset:12px 12px 12px auto;width:440px;max-height:none;border-radius:28px;border:0;box-shadow:inset 0 0 0 1px rgba(255,255,255,.08),inset 0 1px 0 rgba(255,255,255,.08),0 40px 80px -20px rgba(0,0,0,.8)}}
.head{display:flex;align-items:center;gap:10px;padding:18px 18px 10px}
.ttl{flex:1;min-width:0}
.ttl h2{margin:0;font:700 22px/1.1 var(--display);letter-spacing:-.02em}
.ttl p{margin:4px 0 0;color:var(--muted);font-size:13px}
.icon{display:grid;place-items:center;width:42px;height:42px;flex:none;border:0;border-radius:50%;background:var(--surface-2);color:var(--ink);transition:background .2s}
.icon:hover{background:var(--surface-3)}
svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.content{flex:1;overflow-y:auto;overscroll-behavior:contain;padding:8px 18px 18px}
.empty{display:flex;flex-direction:column;align-items:center;text-align:center;gap:8px;padding:48px 0;color:var(--muted)}
.empty img{border-radius:50%;margin-bottom:8px}
.empty p{margin:0}
.empty-title{color:var(--ink);font:600 18px/1.2 var(--display)}
.empty .btn{margin-top:14px}
.list{position:relative;list-style:none;margin:0;padding:0;display:flex;flex-direction:column}
.list li{display:flex;align-items:center;gap:14px;padding:12px 0;border-bottom:1px solid var(--line)}
.list li:last-child{border-bottom:0}
.list img{width:60px;height:60px;border-radius:var(--r);object-fit:cover;flex:none;background:var(--surface-2)}
.info{flex:1;min-width:0;display:flex;flex-direction:column;gap:4px}
.info b{font-weight:600;font-size:15px;line-height:1.25}
.info>span{font-size:13px;color:var(--muted)}
.qty{display:flex;align-items:center;flex:none;height:36px;border-radius:10px;background:var(--surface-2)}
.qty button{display:grid;place-items:center;width:34px;height:36px;border:0;border-radius:10px;background:transparent;color:var(--ink);transition:background .15s}
.qty button:hover{background:var(--surface-3)}
.qty svg{width:15px;height:15px}
.qty span{min-width:18px;text-align:center;font-size:14px;font-weight:600}
.row-enter-active,.row-leave-active{transition:opacity .25s,transform .25s var(--ease)}
.row-enter-from,.row-leave-to{opacity:0;transform:translateX(16px)}
.row-leave-active{position:absolute;left:0;right:0}
.form{display:flex;flex-direction:column;gap:16px}
.seg{display:grid;grid-template-columns:repeat(3,1fr);gap:4px;padding:4px;border-radius:999px;background:var(--bg)}
.seg button{min-height:42px;border:0;border-radius:999px;background:transparent;color:var(--ink2);font-weight:600;font-size:14px;transition:background .2s,color .2s}
.seg button.on{background:var(--ink);color:#111316}
.field{display:flex;flex-direction:column;gap:8px}
.field>span{font-size:13px;font-weight:500;color:var(--ink2)}
input,textarea{font:inherit;font-size:16px;color:var(--ink);background:var(--bg);border:1px solid var(--line);border-radius:16px;padding:14px 16px;outline:none;resize:none;transition:border-color .2s}
input::placeholder,textarea::placeholder{color:var(--muted)}
input:focus,textarea:focus{border-color:var(--leaf)}
.err{margin:0;padding:12px 14px;border-radius:var(--r);background:rgba(255,107,107,.1);color:var(--danger);font-size:14px}
.foot{display:flex;flex-direction:column;gap:12px;padding:16px 18px 18px;border-top:1px solid var(--line)}
.sum{display:flex;justify-content:space-between;align-items:baseline}
.sum span{color:var(--muted);font-size:14px}
.sum b{font-size:24px;font-weight:600}
.wide{width:100%;height:58px;justify-content:space-between;font-size:16px}
.done{display:flex;flex-direction:column;align-items:center;text-align:center;gap:6px;padding-top:40px}
.check{display:grid;place-items:center;width:72px;height:72px;margin-bottom:12px;border-radius:50%;background:var(--leaf-soft);color:var(--leaf);animation:pop .45s var(--ease)}
.check svg{width:34px;height:34px;stroke-width:2.4}
@keyframes pop{from{transform:scale(.8);opacity:0}}
.done h3{margin:0;font:700 22px/1.2 var(--display);letter-spacing:-.02em}
.done p{margin:0}
.sum-line{color:var(--ink2)}
.done .muted{color:var(--muted);max-width:30ch;margin:6px 0 24px}
.fade-enter-active,.fade-leave-active{transition:opacity .25s}
.fade-enter-from,.fade-leave-to{opacity:0}
.sheet-enter-active{transition:transform .4s var(--ease)}
.sheet-leave-active{transition:transform .25s var(--ease)}
.sheet-enter-from,.sheet-leave-to{transform:translateY(100%)}
@media (min-width:768px){.sheet-enter-from,.sheet-leave-to{transform:translateX(calc(100% + 24px))}}
</style>
