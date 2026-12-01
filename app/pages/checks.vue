<script setup lang="ts">
import type {Order,SplitItem} from '~/types'
import {ApiError} from '~/types/api'
import {lineTotal} from '~/stores/order'
import {useApi} from '~/api'
import {onChange} from '~/api/sync'

const auth=useAuthStore()
const hall=useHallStore()
const refs=useRefStore()
const orders=ref<Order[]>([])
const pickedId=ref<number|null>(null)
const error=ref('')
const notice=ref('')
const busy=ref(false)
const choosing=ref(false)
const reasonId=ref<number|null>(null)
const asking=ref(false)
const refundFor=ref<Order|null>(null)
const pendingRefund=ref<{items:SplitItem[],reasonId:number}|null>(null)
const printer=usePrintStore()
const timeFormatter=new Intl.DateTimeFormat('ru-RU',{hour:'2-digit',minute:'2-digit'})

const picked=computed(()=>orders.value.find(item=>item.id===pickedId.value)||null)
const pickedLines=computed(()=>{
    if(!picked.value){
        return []
    }
    return picked.value.lines.filter(item=>!item.deleted)
})
const active=computed(()=>orders.value.filter(item=>!item.voided))
const activeSum=computed(()=>active.value.reduce((acc,item)=>acc+item.total-(item.refunds||[]).reduce((sum,entry)=>sum+entry.amount,0),0))
const voidedCount=computed(()=>orders.value.length-active.value.length)
const reasons=computed(()=>refs.reasonsFor('printed'))
const canVoid=computed(()=>picked.value!==null&&!picked.value.voided&&!busy.value)
const canRefund=computed(()=>{
    if(!canVoid.value||picked.value===null){
        return false
    }
    const back=(picked.value.refunds||[]).reduce((sum,entry)=>sum+entry.amount,0)
    return back<picked.value.total
})

function placeOf(order:Order){
    if(order.type==='delivery'){
        return 'Доставка'
    }
    if(order.tableId===null){
        return 'С собой'
    }
    for(const item of hall.halls){
        const table=item.tables.find(entry=>entry.id===order.tableId)
        if(table){
            return 'Стол '+table.name
        }
    }
    return '—'
}

function timeOf(value:string|null){
    if(!value){
        return '—'
    }
    return timeFormatter.format(new Date(value))
}

function payText(order:Order){
    const names:string[]=[]
    for(const payment of order.payments){
        const type=refs.payTypes.find(item=>item.id===payment.payTypeId)
        if(type&&payment.amount>0&&!names.includes(type.name)){
            names.push(type.name)
        }
    }
    return names.join(', ')
}

function errorText(caught:unknown){
    if(caught instanceof ApiError&&caught.status===0){
        return 'Нет связи'
    }
    if(caught instanceof Error){
        return caught.message
    }
    return 'Не удалось выполнить действие'
}

async function load(){
    orders.value=await useApi().getClosedOrders()
    if(!picked.value){
        pickedId.value=null
        const first=orders.value[0]
        if(first){
            pickedId.value=first.id
        }
    }
}

function startVoid(){
    error.value=''
    notice.value=''
    choosing.value=true
}

async function confirmVoid(managerPin?:string){
    const order=picked.value
    if(!order||reasonId.value===null){
        return
    }
    busy.value=true
    try{
        await useApi().voidOrder(order.id,reasonId.value,managerPin)
        notice.value='Чек №'+order.number+' аннулирован'
        const list=await useApi().getOrderDocuments(order.id)
        const found=list.filter(item=>item.kind==='void').pop()
        if(found){
            found.place=placeOf(order)
            await printer.print(found)
        }
        await load()
    }catch(caught){
        error.value=errorText(caught)
    }
    busy.value=false
}

function chooseReason(id:number){
    reasonId.value=id
    choosing.value=false
    if(auth.can('order.void')){
        confirmVoid()
        return
    }
    asking.value=true
}

function approved(pin:string){
    asking.value=false
    if(pendingRefund.value){
        sendRefund(pin)
        return
    }
    confirmVoid(pin)
}

function startRefund(){
    error.value=''
    notice.value=''
    refundFor.value=picked.value
}

function askRefund(items:SplitItem[],reasonId:number){
    pendingRefund.value={items,reasonId}
    if(auth.can('order.void')){
        sendRefund()
        return
    }
    asking.value=true
}

async function sendRefund(managerPin?:string){
    const order=refundFor.value
    const pending=pendingRefund.value
    if(!order||!pending){
        return
    }
    busy.value=true
    try{
        await useApi().refundOrder(order.id,pending.items,pending.reasonId,managerPin)
        notice.value='Возврат по чеку №'+order.number+' оформлен'
        refundFor.value=null
        pendingRefund.value=null
        const list=await useApi().getOrderDocuments(order.id)
        const found=list.filter(item=>item.kind==='refund').pop()
        if(found){
            found.place=placeOf(order)
            await printer.print(found)
        }
        await load()
    }catch(caught){
        error.value=errorText(caught)
        pendingRefund.value=null
    }
    busy.value=false
}

onChange(event=>{
    if(event.type==='order'||event.type==='shift'){
        load()
    }
})

onMounted(async()=>{
    if(!auth.can('pay')&&!auth.can('order.void')){
        await navigateTo('/')
        return
    }
    try{
        await hall.load()
        await refs.load()
        await load()
    }catch(caught){
        error.value=errorText(caught)
    }
})
</script>

<template>
    <section class="rs flex-1 grid grid-cols-[minmax(0,62fr)_minmax(0,38fr)] gap-1 p-1 min-h-0">
        <div class="flex flex-col gap-1 min-h-0">
            <p v-if="error" role="alert" class="rs-msg rs-msg--err">{{error}}</p>
            <p v-if="notice" role="status" class="rs-msg">{{notice}}</p>
            <section class="overflow-auto min-h-0 flex-1 rs-sheet" aria-label="Закрытые чеки смены">
                <table class="rs-rows">
                    <thead><tr><th>№</th><th>Место</th><th>Закрыт</th><th>Оплата</th><th class="text-right!">Сумма</th></tr></thead>
                    <tbody>
                        <tr v-for="order in orders" :key="order.id" class="rs-check" :class="{'rs-check--sel':order.id===pickedId,'rs-rows--stop':!!order.voided}" :aria-selected="order.id===pickedId" tabindex="0" @click="pickedId=order.id" @keydown.enter="pickedId=order.id">
                            <td>{{order.number}}</td>
                            <td>{{placeOf(order)}}</td>
                            <td>{{timeOf(order.closedAt)}}</td>
                            <td><span v-if="order.voided" class="rs-stop-text">Аннулирован</span><template v-else>{{payText(order)}}</template></td>
                            <td class="text-right"><AppMoney :value="order.total"/></td>
                        </tr>
                    </tbody>
                </table>
                <p v-if="orders.length===0" class="rs-label p-3">В этой смене ещё нет оплаченных чеков</p>
            </section>
        </div>
        <aside class="rs-side p-0!" aria-label="Чек">
            <div class="rs-info">
                <div>Чеков: {{active.length}} на <AppMoney :value="activeSum"/></div>
                <div>Аннулировано: {{voidedCount}}</div>
            </div>
            <div class="flex-1 overflow-auto min-h-0 rs-sheet px-2 py-1">
                <template v-if="picked">
                    <p class="font-bold py-1">Чек №{{picked.number}}, {{placeOf(picked)}}</p>
                    <div v-for="line in pickedLines" :key="line.id" class="flex justify-between gap-2 py-0.5 border-b rs-stop-row">
                        <span>{{line.name}} x{{line.qty}}</span>
                        <AppMoney :value="lineTotal(line)"/>
                    </div>
                    <p class="flex justify-between font-bold pt-1"><span>Итого</span><AppMoney :value="picked.total"/></p>
                    <p v-for="item in picked.refunds||[]" :key="item.id" class="rs-void-note pt-2">Возврат {{timeOf(item.at)}}, {{item.byName}}: {{item.lines.map(line=>line.name+' x'+line.qty).join(', ')}}, <AppMoney :value="item.amount"/> ({{item.reason}})</p>
                    <p v-if="picked.voided" class="rs-void-note pt-2">Аннулирован в {{timeOf(picked.voided.at)}}, {{picked.voided.byName}}: {{picked.voided.reason}}</p>
                </template>
                <p v-else class="rs-label">Выберите чек</p>
            </div>
            <ReasonDialog :open="choosing" title="Причина аннулирования" :reasons="reasons" @close="choosing=false" @choose="chooseReason"/>
            <div v-if="!choosing" class="grid grid-cols-2 gap-1">
                <button type="button" class="rs-key rs-key--fn min-h-[52px]!" :disabled="!canRefund" @click="startRefund">Возврат</button>
                <button type="button" class="rs-key rs-key--no min-h-[52px]!" :disabled="!canVoid||!!(picked&&picked.refunds&&picked.refunds.length)" @click="startVoid">Аннулировать чек</button>
            </div>
            <button type="button" class="rs-key min-h-[52px]!" aria-label="В меню" @click="navigateTo('/')">
                <svg viewBox="0 0 40 40" class="rs-glyph" aria-hidden="true"><path d="M11 11l18 18M29 11L11 29"/></svg>
            </button>
        </aside>
        <ManagerDialog :open="asking" right="order.void" @close="asking=false;pendingRefund=null" @approved="approved"/>
        <RefundDialog :order="refundFor" :reasons="reasons" :busy="busy" @close="refundFor=null" @refund="askRefund"/>
    </section>
</template>
