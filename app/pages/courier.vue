<script setup lang="ts">
import type {Delivery} from '~/types'
import {deliveryStatusNames,payKindNames,deliveryChange} from '~/stores/delivery'
import {ApiError} from '~/types/api'

type Tab='work'|'available'|'finished'

definePageMeta({chrome:'own'})

const courier=useCourierStore()
const auth=useAuthStore()
const sync=useSyncStore()
const search=ref('')
const error=ref('')
const busy=ref(false)
const tab=ref<Tab>('work')
const tabs:{key:Tab,name:string}[]=[{key:'work',name:'В работе'},{key:'available',name:'Доступные'},{key:'finished',name:'Завершенные'}]

const cards=computed(()=>{
    if(tab.value==='available'){
        return courier.available
    }
    return courier.inWork
})

const shown=computed(()=>{
    const query=search.value.trim().toLowerCase()
    if(!query){
        return cards.value
    }
    return cards.value.filter((item)=>(item.number+' '+item.address).toLowerCase().includes(query))
})
const tabTitle=computed(()=>{
    if(tab.value==='available'){
        return 'Доступные заказы'
    }
    if(tab.value==='finished'){
        return 'Завершенные заказы'
    }
    return 'Мои заказы'
})

function payWord(item:Delivery){
    if(item.payKind==='cash'){
        return 'наличными'
    }
    if(item.payKind==='card'){
        return 'картой курьеру'
    }
    return 'онлайн'
}

async function exit(){
    const failure=await navigateTo('/login')
    if(failure){
        return
    }
    await auth.logout()
}

function countOf(key:Tab){
    if(key==='available'){
        return courier.available.length
    }
    if(key==='finished'){
        return courier.finished.length
    }
    return courier.inWork.length
}
const timeFormatter=new Intl.DateTimeFormat('ru-RU',{hour:'2-digit',minute:'2-digit'})
const now=ref(Date.now())
let timer:ReturnType<typeof setInterval>|null=null

function timeOf(value:string|null){
    if(!value){
        return '—'
    }
    return timeFormatter.format(new Date(value))
}

async function run(action:()=>Promise<unknown>){
    error.value=''
    busy.value=true
    try{
        await action()
    }catch(caught){
        if(caught instanceof ApiError&&caught.status===409){
            error.value='Заказ уже взял другой курьер'
            await courier.load()
        }else if(caught instanceof Error){
            error.value=caught.message
        }else{
            error.value='Не удалось выполнить действие'
        }
    }
    busy.value=false
}

function minutesLeft(item:Delivery){
    if(!item.desiredAt){
        return null
    }
    return Math.floor((new Date(item.desiredAt).getTime()-now.value)/60000)
}

function timeClass(item:Delivery){
    const left=minutesLeft(item)
    if(left===null){
        return 'rc-time--none'
    }
    if(left<0){
        return 'rc-time--late'
    }
    if(left<30){
        return 'rc-time--soon'
    }
    return 'rc-time--ok'
}

function timeText(item:Delivery){
    const left=minutesLeft(item)
    if(left===null||!item.desiredAt){
        return 'как можно скорее'
    }
    const at=timeFormatter.format(new Date(item.desiredAt))
    if(left<0){
        return at+' · опоздание '+(-left)+' мин'
    }
    return at+' · осталось '+left+' мин'
}

async function take(id:number){
    await run(()=>courier.take(id))
    if(!error.value){
        tab.value='work'
    }
}

function canOnWay(item:Delivery){
    return item.status==='courier'||item.status==='assembled'
}

onMounted(async()=>{
    timer=setInterval(()=>{
        now.value=Date.now()
    },30000)
    await run(()=>courier.load())
})

onBeforeUnmount(()=>{
    if(timer){
        clearInterval(timer)
    }
})
</script>

<template>
    <section class="cr flex-1 flex flex-col min-h-0 overflow-auto">
        <header class="cr-head">
            <button type="button" class="cr-burger" aria-label="Выход" title="Выход" @click="exit">
                <svg viewBox="0 0 24 24" class="w-6 h-6" aria-hidden="true"><path d="M3 6h18M3 12h18M3 18h12" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>
            </button>
            <label class="cr-search">
                <svg viewBox="0 0 24 24" class="w-5 h-5 shrink-0" aria-hidden="true"><circle cx="10" cy="10" r="6" fill="none" stroke="currentColor" stroke-width="2"/><path d="M15 15l5 5" stroke="currentColor" stroke-width="2"/></svg>
                <input v-model="search" type="search" placeholder="Номер заказа или адрес" aria-label="Поиск доставки">
            </label>
            <ClientOnly>
                <span v-if="!sync.online" class="cr-chip rc-time--late" role="status">Нет сети</span>
                <span v-if="sync.pending>0" class="cr-chip rc-time--soon" role="status">В очереди: {{sync.pending}}</span>
            </ClientOnly>
        </header>
        <h1 class="cr-title">{{tabTitle}} <span class="cr-count">{{countOf(tab)}}</span></h1>
        <div class="cr-tabs" role="tablist" aria-label="Доставки">
            <button v-for="item in tabs" :key="item.key" type="button" role="tab" class="cr-tab" :aria-selected="tab===item.key" @click="tab=item.key">{{item.name}} · {{countOf(item.key)}}</button>
        </div>
        <div class="cr-sum">
            <div>Наличных на руках <AppMoney :value="courier.summary.cashCollected" class="block text-[18px] font-bold cr-strong"/></div>
            <div>Выполнено <b>{{courier.summary.done.length}}</b></div>
        </div>
        <p v-if="error" role="alert" class="cr-err">{{error}}</p>
        <template v-if="tab!=='finished'">
            <div class="cr-list">
                <p v-if="shown.length===0" role="status" class="cr-empty">{{tab==='available'?'Свободных доставок нет':'Активных доставок нет'}}</p>
                <article v-for="item in shown" :key="item.id" class="cr-card" :aria-label="'Доставка № '+item.number">
                    <div class="cr-card__addr">
                        <span class="cr-dot" :class="item.status==='on_way'?'cr-dot--way':''" aria-hidden="true"></span>
                        <span>{{item.address}}</span>
                        <svg viewBox="0 0 24 24" class="cr-nav" aria-hidden="true"><path d="M3 11l18-8-8 18-2-8z"/></svg>
                    </div>
                    <p class="cr-muted"><AppMoney :value="item.total"/> {{payWord(item)}}<template v-if="item.payKind==='cash'&&item.changeFrom!==null"> · <AppMoney :value="deliveryChange(item)"/> сдача с {{item.changeFrom}}</template></p>
                    <p class="cr-muted">{{item.customerName}} · <span class="tabular-nums cr-link">{{item.phone}}</span><template v-if="item.comment"> · {{item.comment}}</template></p>
                    <div class="cr-chips">
                        <span class="cr-chip" :class="timeClass(item)" data-testid="courier-time">{{timeText(item)}}</span>
                        <span class="cr-chip">{{deliveryStatusNames[item.status]}}</span>
                        <span class="cr-chip">{{item.zoneName}}</span>
                        <span class="cr-no">№{{item.number}}</span>
                    </div>
                    <dl class="cr-pay">
                        <dt>Способ оплаты</dt><dd class="cr-link">{{payKindNames[item.payKind]}}</dd>
                        <template v-if="item.payKind==='cash'&&item.changeFrom!==null"><dt>сдача</dt><dd><AppMoney :value="deliveryChange(item)"/></dd></template>
                        <dt class="cr-total">Итого</dt><dd class="cr-total"><AppMoney :value="item.total"/></dd>
                    </dl>
                    <button v-if="tab==='available'" type="button" class="cr-btn cr-btn--main" :disabled="busy" @click="take(item.id)">Взять</button>
                    <div v-else class="grid grid-cols-3 gap-2">
                        <button type="button" class="cr-btn" :class="canOnWay(item)?'cr-btn--main':''" :disabled="busy||!canOnWay(item)" @click="run(()=>courier.onWay(item.id))">В пути</button>
                        <button type="button" class="cr-btn" :class="item.status==='on_way'?'cr-btn--main':''" :disabled="busy||item.status!=='on_way'" @click="run(()=>courier.delivered(item.id))">Доставлен</button>
                        <button type="button" class="cr-btn cr-btn--go" :disabled="busy||(item.status!=='on_way'&&item.status!=='delivered')" @click="run(()=>courier.done(item.id))">Выполнен</button>
                    </div>
                </article>
            </div>
        </template>
        <section v-else class="p-3" aria-label="Завершенные">
            <p v-if="courier.finished.length===0" role="status" class="cr-empty">Завершенных доставок нет</p>
            <div v-else class="overflow-auto rounded-xl">
                <table class="cr-table">
                    <thead><tr><th>№</th><th>Адрес</th><th>Статус</th><th>Время</th><th>Оплата</th><th class="text-right">Сумма</th><th class="text-right">Наличными</th></tr></thead>
                    <tbody>
                        <tr v-for="item in courier.finished" :key="item.id">
                            <td>{{item.number}}</td><td>{{item.address}}</td><td>{{deliveryStatusNames[item.status]}}</td><td class="tabular-nums">{{timeOf(item.deliveredAt)}}</td><td>{{payKindNames[item.payKind]}}</td>
                            <td class="text-right"><AppMoney :value="item.total"/></td><td class="text-right"><AppMoney :value="item.cashCollected"/></td>
                        </tr>
                    </tbody>
                </table>
            </div>
        </section>
    </section>
</template>
