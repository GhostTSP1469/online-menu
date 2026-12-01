<script setup lang="ts">
import type {Order} from '~/types'

type Mode='edit'|'close'|'pick'

const hall=useHallStore()
const auth=useAuthStore()
const route=useRoute()
const title=useState<{path:string,text:string}>('rs-title',()=>({path:'',text:''}))
const mode=ref<Mode>('edit')
const details=ref(false)
const timeFormatter=new Intl.DateTimeFormat('ru-RU',{hour:'2-digit',minute:'2-digit'})

const currentHall=computed(()=>hall.halls.find((item)=>item.id===hall.currentHallId))
const tables=computed(()=>{
    if(!currentHall.value){
        return []
    }
    return currentHall.value.tables
})
const cards=computed(()=>{
    const list:{order:Order,label:string,table:string}[]=[]
    for(const table of tables.value){
        const orders=hall.ordersOfTable(table.id)
        orders.forEach((order,index)=>{
            let label=table.name
            if(orders.length>1){
                label=table.name+'.'+(index+1)
            }
            list.push({order,label,table:table.name})
        })
    }
    hall.takeaway.forEach((order,index)=>{
        list.push({order,label:'С собой '+(index+1),table:'С собой'})
    })
    return list
})
const busy=ref(false)

async function takeaway(){
    if(busy.value){
        return
    }
    busy.value=true
    try{
        const created=await useOrderStore().create(null,1,'takeaway')
        await navigateTo('/order/'+created.id)
    }catch(caught){
        busy.value=false
    }
}
const heading=computed(()=>{
    let hallName=''
    if(currentHall.value){
        hallName=currentHall.value.name
    }
    let name=''
    if(auth.employee){
        name=auth.employee.name
    }
    if(mode.value==='close'){
        return 'Список заказов для закрытия: '+hallName+', '+name
    }
    if(mode.value==='pick'){
        return 'Выбор стола: '+hallName+', '+name
    }
    return 'Выбор заказа для редактирования: '+hallName+', '+name
})
const canPay=computed(()=>auth.can('pay'))
const canCreate=computed(()=>auth.can('order.create'))

function waiterName(order:Order){
    if(auth.employee&&order.waiterId===auth.employee.id){
        return auth.employee.name
    }
    return 'Официант '+order.waiterId
}

function statusName(order:Order){
    if(order.status==='precheck'){
        return 'Пречек'
    }
    return 'Основная'
}

function paid(order:Order){
    return order.payments.reduce((sum,item)=>sum+item.amount,0)
}

function money(value:number){
    return value.toFixed(2)
}

async function openCard(order:Order){
    if(mode.value==='close'){
        await navigateTo('/order/'+order.id+'/pay')
        return
    }
    await navigateTo('/order/'+order.id)
}

async function openTable(id:number){
    if(mode.value==='pick'){
        await navigateTo('/table/'+id+'?new=1')
        return
    }
    await navigateTo('/table/'+id)
}

function toggle(next:Mode){
    if(mode.value===next){
        mode.value='edit'
        return
    }
    mode.value=next
}

watchEffect(()=>{
    title.value={path:'/hall',text:heading.value}
})

onMounted(async()=>{
    if(route.query.mode==='pick'&&canCreate.value){
        mode.value='pick'
    }
    await hall.load()
    const first=hall.halls[0]
    if(hall.currentHallId===null&&first){
        hall.currentHallId=first.id
    }
})
</script>

<template>
    <section class="rs flex-1 grid grid-cols-[minmax(0,81fr)_minmax(0,19fr)] min-h-0">
        <div class="flex flex-col gap-2 min-h-0 pl-1 pt-1">
            <div v-if="mode==='pick'" class="rs-cards max-h-[238px] overflow-auto" role="group" aria-label="Выбор стола">
                <button v-for="table in tables" :key="table.id" type="button" class="rs-key rs-key--fn min-h-[96px]! flex-col! text-[30px]!" :aria-label="'Выбрать стол '+table.name" @click="openTable(table.id)">
                    <svg viewBox="0 0 40 40" class="w-9 h-9" aria-hidden="true"><rect x="12" y="12" width="16" height="16" rx="3" fill="none" stroke="#000" stroke-width="2"/><path d="M16 7h8M16 33h8M7 16v8M33 16v8" stroke="#000" stroke-width="2.5"/></svg>
                    <span :class="hall.ordersOfTable(table.id).length>0?'rs-taken':''">{{table.name}}</span>
                </button>
            </div>
            <div v-else class="rs-cards max-h-[238px] overflow-auto" role="list" aria-label="Заказы зала">
                <button v-for="card in cards" :key="card.order.id" type="button" role="listitem" class="rs-card" :class="[card.order.status==='precheck'?'rs-card--pre':'',auth.employee&&card.order.waiterId===auth.employee.id?'rs-card--mine':'']" :aria-label="'Заказ '+card.label+', сумма '+money(card.order.total)" @click="openCard(card.order)">
                    <span class="rs-card__top"><span class="rs-card__table">{{card.label}}</span><span class="rs-card__sum">{{money(card.order.total)}}</span></span>
                    <span class="rs-card__row"><span>{{waiterName(card.order)}}</span><span>{{timeFormatter.format(new Date(card.order.openedAt))}}</span></span>
                    <span class="pl-1">{{statusName(card.order)}}</span>
                    <span v-if="details" class="rs-card__row pl-1"><span>Заказ № {{card.order.number}}</span><span>*/{{card.order.guests}}</span></span>
                    <span v-if="paid(card.order)>0" class="font-bold pl-1">Оплачено: {{money(paid(card.order))}}</span>
                    <span class="rs-card__flags">
                        <span v-if="card.order.status==='precheck'" class="rs-card__flag">ПРЕЧЕК</span>
                        <span v-if="card.order.lines.some((line)=>line.packageNo===null&&!line.deleted)" class="rs-card__flag">НЕ ОТПРАВЛЕН</span>
                    </span>
                </button>
            </div>
            <p v-if="mode!=='pick'&&cards.length===0" class="px-2 rs-note font-bold" role="status">В зале нет открытых заказов</p>
            <HallMap class="flex-1" :tables="tables" @select="openTable"/>
        </div>
        <aside class="rs-side" aria-label="Действия">
            <div class="rs-pair">
                <button type="button" class="rs-key rs-key--go" :disabled="!canCreate" :aria-pressed="mode==='pick'" @click="toggle('pick')">Создание заказа</button>
                <button type="button" class="rs-key rs-key--fn" :disabled="!canPay" :aria-pressed="mode==='close'" @click="toggle('close')">Закрыть заказ</button>
                <button type="button" class="rs-key rs-key--go" :disabled="!canCreate||busy" @click="takeaway">С собой</button>
                <button type="button" class="rs-key rs-key--fn rs-key--small" :aria-pressed="details" @click="details=!details">Подробнее</button>
                <button type="button" class="rs-key rs-key--fn rs-key--small" @click="navigateTo('/')">Главное меню</button>
            </div>
            <HallTabs v-model="hall.currentHallId" :halls="hall.halls"/>
            <div class="rs-legend mt-auto p-1" aria-hidden="true">
                <span><i></i>свободен</span>
                <span><i class="rs-legend__mine"></i>мой</span>
                <span><i class="rs-legend__busy"></i>занят</span>
                <span><i class="rs-legend__pre"></i>пречек</span>
            </div>
        </aside>
    </section>
</template>
