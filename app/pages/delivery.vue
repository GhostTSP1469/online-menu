<script setup lang="ts">
import type {Delivery,DeliveryStatus} from '~/types'
import {deliveryStatusNames,deliveryNextStatuses,payKindNames,deliveryChange} from '~/stores/delivery'

definePageMeta({chrome:'own'})

const delivery=useDeliveryStore()
const auth=useAuthStore()
const sync=useSyncStore()
const search=ref('')
const error=ref('')
const busy=ref(false)
const creating=ref(false)
const mapOpen=ref(false)
const cancelOpen=ref(false)
const timeFormatter=new Intl.DateTimeFormat('ru-RU',{hour:'2-digit',minute:'2-digit'})
const groups:{key:string,name:string,statuses:DeliveryStatus[]}[]=[
    {key:'new',name:'Новые',statuses:['new','accepted','confirmed']},
    {key:'kitchen',name:'Кухня',statuses:['to_kitchen','cooking','cooked','assembling','assembled']},
    {key:'way',name:'Курьер',statuses:['courier','on_way','delivered']},
    {key:'end',name:'Завершены',statuses:['done','cancelled']}
]
const groupKey=ref('')

const rows=computed(()=>{
    const group=groups.find((item)=>item.key===groupKey.value)
    let list=delivery.list
    if(group){
        list=list.filter((item)=>group.statuses.includes(item.status))
    }
    const query=search.value.trim().toLowerCase()
    if(query){
        list=list.filter((item)=>matches(item,query))
    }
    return list
})
const deliveredCount=computed(()=>countOf(['delivered','done']))
const cancelledCount=computed(()=>countOf(['cancelled']))
const activeCount=computed(()=>delivery.list.length-deliveredCount.value-cancelledCount.value)
const current=computed(()=>delivery.current)
const nextStatuses=computed(()=>{
    if(!current.value){
        return []
    }
    return deliveryNextStatuses(current.value.status,current.value.type).filter((item)=>item!=='cancelled')
})
const canCancel=computed(()=>current.value!==null&&current.value.status!=='done'&&current.value.status!=='cancelled')

function matches(item:Delivery,query:string){
    const text=(item.number+' '+item.phone+' '+item.customerName+' '+item.address).toLowerCase()
    return text.includes(query)
}

function pillOf(status:DeliveryStatus){
    if(status==='new'||status==='accepted'||status==='confirmed'||status==='done'||status==='delivered'){
        return ''
    }
    if(status==='cancelled'){
        return 'dl-pill--cancel'
    }
    if(status==='courier'||status==='on_way'){
        return 'dl-pill--way'
    }
    return 'dl-pill--work'
}

async function openFromMap(id:number){
    mapOpen.value=false
    await delivery.open(id)
}

async function exit(){
    const failure=await navigateTo('/login')
    if(failure){
        return
    }
    await auth.logout()
}

function countOf(statuses:DeliveryStatus[]){
    return delivery.list.filter((item)=>statuses.includes(item.status)).length
}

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
        if(caught instanceof Error){
            error.value=caught.message
        }else{
            error.value='Не удалось выполнить действие'
        }
    }
    busy.value=false
}

async function select(id:number){
    creating.value=false
    await run(()=>delivery.open(id))
}

async function setStatus(status:DeliveryStatus){
    if(!current.value){
        return
    }
    const id=current.value.id
    await run(()=>delivery.setStatus(id,status))
}

async function cancel(reasonId:number){
    cancelOpen.value=false
    if(!current.value){
        return
    }
    const id=current.value.id
    await run(()=>delivery.cancel(id,reasonId))
}

async function assign(event:Event){
    if(!current.value){
        return
    }
    const id=current.value.id
    const value=(event.target as HTMLSelectElement).value
    let courierId:number|null=null
    if(value!==''){
        courierId=Number(value)
    }
    await run(()=>delivery.assign(id,courierId))
}

async function created(id:number){
    creating.value=false
    await run(()=>delivery.open(id))
}

async function toggleActive(){
    await run(()=>delivery.loadList(!delivery.activeOnly))
}

onMounted(async()=>{
    await run(()=>delivery.load())
})
</script>

<template>
    <section class="dl flex-1 flex min-h-0">
        <nav class="dl-rail" aria-label="Разделы">
            <button type="button" class="dl-rail__btn" aria-label="В меню" title="В меню" @click="navigateTo('/')">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg>
            </button>
            <button type="button" class="dl-rail__btn" :class="!creating&&!mapOpen?'dl-rail__btn--on':''" aria-label="Список заказов" title="Список заказов" @click="creating=false;mapOpen=false">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.5 6.7 19.4l1.2-6L3.4 9.3l6-.7z"/></svg>
            </button>
            <button type="button" class="dl-rail__btn" :class="creating?'dl-rail__btn--on':''" aria-label="Новый заказ доставки" title="Новый заказ" @click="creating=true;mapOpen=false">
                <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="3" width="14" height="18" rx="2"/><circle cx="12" cy="10" r="3"/><path d="M8 17c1-2 7-2 8 0"/></svg>
            </button>
            <button type="button" class="dl-rail__btn" :class="mapOpen&&!creating?'dl-rail__btn--on':''" aria-label="Карта курьеров" title="Карта курьеров" @click="mapOpen=true;creating=false">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/></svg>
            </button>
            <button type="button" class="dl-rail__btn dl-rail__btn--exit" aria-label="Выход" title="Выход" @click="exit">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h12M12 7l5 5-5 5M20 4v16"/></svg>
            </button>
        </nav>
        <div class="flex-1 flex flex-col min-w-0 min-h-0">
            <template v-if="creating">
                <header class="dl-top">
                    <button type="button" class="dl-btn dl-btn--text px-2!" aria-label="К списку заказов" @click="creating=false">
                        <svg viewBox="0 0 24 24" class="w-6 h-6" aria-hidden="true"><path d="M20 12H4M9 7l-5 5 5 5" fill="none" stroke="#8b7adf" stroke-width="1.8"/></svg>
                    </button>
                    <h1 class="dl-caps text-[15px]!">Новый заказ</h1>
                </header>
                <p v-if="error" role="alert" class="dl-err px-5 pt-2">{{error}}</p>
                <DeliveryForm class="flex-1 min-h-0" @close="creating=false" @created="created"/>
            </template>
            <template v-else-if="mapOpen">
                <header class="dl-top">
                    <h1 class="dl-title mr-auto">Карта курьеров</h1>
                </header>
                <CourierMap @select="openFromMap"/>
            </template>
            <template v-else>
                <header class="dl-top">
                    <h1 class="dl-title mr-auto">Список заказов</h1>
                    <ClientOnly>
                        <span v-if="!sync.online" class="dl-pill dl-pill--cancel" role="status">Нет сети</span>
                        <span v-if="sync.pending>0" class="dl-pill dl-pill--work" role="status">В очереди: {{sync.pending}}</span>
                    </ClientOnly>
                    <label class="dl-search">
                        <svg viewBox="0 0 24 24" class="w-5 h-5 shrink-0" aria-hidden="true"><circle cx="10" cy="10" r="6" fill="none" stroke="#555" stroke-width="2"/><path d="M15 15l5 5" stroke="#555" stroke-width="2"/></svg>
                        <input v-model="search" type="search" placeholder="Поиск" aria-label="Поиск заказа">
                    </label>
                    <button type="button" class="dl-btn dl-btn--outline" :aria-pressed="delivery.activeOnly" @click="toggleActive">{{delivery.activeOnly?'Показать все':'Только активные'}}</button>
                    <button type="button" class="dl-btn" @click="creating=true"><svg viewBox="0 0 24 24" class="w-5 h-5" aria-hidden="true"><path d="M12 4v16M4 12h16" stroke="currentColor" stroke-width="2.4"/></svg>Новый заказ</button>
                </header>
                <div class="dl-stats">
                    <div class="dl-stat">Доставленные<b class="dl-stat__done">{{deliveredCount}}</b></div>
                    <div class="dl-stat">Отмененные<b class="dl-stat__cancel">{{cancelledCount}}</b></div>
                    <div class="dl-stat">В работе<b class="dl-stat__work">{{activeCount}} <span class="text-[15px] font-normal">из {{delivery.list.length}}</span></b></div>
                </div>
                <div class="dl-tabs" role="group" aria-label="Статусы">
                    <button type="button" class="dl-tab" :aria-pressed="groupKey===''" @click="groupKey=''">Все <span class="dl-tab__n">{{delivery.list.length}}</span></button>
                    <button v-for="item in groups" :key="item.key" type="button" class="dl-tab" :aria-pressed="groupKey===item.key" @click="groupKey=item.key">{{item.name}} <span class="dl-tab__n">{{countOf(item.statuses)}}</span></button>
                </div>
                <p v-if="error" role="alert" class="dl-err px-5 pt-2">{{error}}</p>
                <div class="flex-1 flex min-h-0">
                    <div class="flex-1 min-w-0 overflow-auto" aria-label="Заказы доставки">
                        <table class="dl-table">
                            <thead><tr><th>Создан</th><th>Отдать</th><th>Номер заказа</th><th>Гость</th><th>Способ доставки</th><th v-if="!current">Курьер</th><th>Статус заказа</th><th class="text-right!">Сумма</th></tr></thead>
                            <tbody>
                                <tr v-if="rows.length===0"><td :colspan="current?7:8" class="dl-muted">Заказов нет</td></tr>
                                <tr v-for="item in rows" :key="item.id" tabindex="0" :aria-selected="current!==null&&current.id===item.id" @click="select(item.id)" @keydown.enter="select(item.id)">
                                    <td class="whitespace-nowrap">Сегодня к {{timeOf(item.createdAt)}}</td>
                                    <td class="whitespace-nowrap">{{item.desiredAt?'К '+timeOf(item.desiredAt):'Скорее'}}</td>
                                    <td><span class="dl-link">{{item.number}}</span></td>
                                    <td><span class="dl-link">{{item.phone}}</span>, <span class="dl-name">{{item.customerName}}</span></td>
                                    <td class="max-w-56 truncate">{{item.type==='pickup'?'Самовывоз':item.address}}</td>
                                    <td v-if="!current"><span v-if="item.courierName" class="dl-chip">{{item.courierName}}</span><span v-else class="dl-faint">—</span></td>
                                    <td><span class="dl-pill" :class="pillOf(item.status)">{{deliveryStatusNames[item.status]}}</span></td>
                                    <td class="text-right whitespace-nowrap"><AppMoney :value="item.total"/></td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                    <section v-if="current" class="dl-card w-[350px] shrink-0" aria-label="Заказ доставки">
                        <div class="flex items-center gap-2">
                            <h2 class="text-[20px] font-bold">Доставка № {{current.number}}</h2>
                            <span class="dl-pill" :class="pillOf(current.status)">{{deliveryStatusNames[current.status]}}</span>
                            <span class="dl-chip ml-auto">{{current.type==='pickup'?'Самовывоз':'Доставка'}}</span>
                        </div>
                        <h3 class="dl-caps">Данные гостя</h3>
                        <dl class="dl-grid2">
                            <dt>Гость</dt><dd>{{current.customerName}} · <span class="tabular-nums">{{current.phone}}</span></dd>
                            <template v-if="current.type==='delivery'"><dt>Адрес</dt><dd>{{current.address}} · {{current.zoneName}}</dd></template>
                            <dt>Ко времени</dt><dd>{{timeOf(current.desiredAt)}}</dd>
                            <dt>Оплата</dt><dd>{{payKindNames[current.payKind]}}<template v-if="current.changeFrom!==null"> · сдача с {{current.changeFrom}} = <AppMoney :value="deliveryChange(current)"/></template></dd>
                            <template v-if="current.comment"><dt>Комментарий</dt><dd>{{current.comment}}</dd></template>
                            <template v-if="current.cancelReason"><dt>Причина отмены</dt><dd>{{current.cancelReason}}</dd></template>
                        </dl>
                        <h3 class="dl-caps">Состав заказа</h3>
                        <dl class="dl-grid2">
                            <template v-for="line in current.order.lines.filter((item)=>!item.deleted)" :key="line.id"><dt class="dl-strong">{{line.name}}</dt><dd class="text-right tabular-nums">× {{line.qty}}</dd></template>
                            <template v-if="current.fee>0"><dt>Доставка</dt><dd class="text-right"><AppMoney :value="current.fee"/></dd></template>
                            <dt class="font-bold dl-strong">Общая сумма</dt><dd class="text-right font-bold"><AppMoney :value="current.total"/></dd>
                        </dl>
                        <label v-if="current.type==='delivery'" class="flex flex-col gap-1">
                            <span class="dl-caps">Курьер</span>
                            <select class="rc-input" aria-label="Курьер" :value="current.courierId===null?'':String(current.courierId)" :disabled="busy||!canCancel" @change="assign">
                                <option value="">Не назначен</option>
                                <option v-for="item in delivery.couriers" :key="item.id" :value="String(item.id)">{{item.name}}</option>
                            </select>
                        </label>
                        <div class="flex flex-wrap gap-2">
                            <button v-for="status in nextStatuses" :key="status" type="button" class="dl-step" :disabled="busy" @click="setStatus(status)">{{deliveryStatusNames[status]}}</button>
                            <button v-if="canCancel" type="button" class="dl-btn dl-btn--danger min-h-11! px-4!" :disabled="busy" @click="cancelOpen=true">Отменить</button>
                            <button v-if="canCancel" type="button" class="dl-btn dl-btn--outline min-h-11! px-4!" @click="navigateTo('/order/'+current.orderId)">Открыть заказ</button>
                        </div>
                        <h3 class="dl-caps">История</h3>
                        <ol class="flex flex-col gap-1 text-[13px]">
                            <li v-for="(step,index) in current.history" :key="index" class="flex justify-between"><span>{{deliveryStatusNames[step.status]}}</span><span class="tabular-nums dl-muted">{{timeOf(step.at)}}</span></li>
                        </ol>
                    </section>
                </div>
            </template>
        </div>
        <BaseDialog :open="cancelOpen" title="Причина отмены" @close="cancelOpen=false">
            <div class="grid grid-cols-2 gap-2">
                <TileButton v-for="item in delivery.cancelReasons" :key="item.id" @click="cancel(item.id)">{{item.name}}</TileButton>
            </div>
        </BaseDialog>
    </section>
</template>
