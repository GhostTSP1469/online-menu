<script setup lang="ts">
import type {Payment,OrderDocument,OrderDocumentKind} from '~/types'
import {ApiError} from '~/types/api'
import {useApi} from '~/api'

definePageMeta({chrome:'own'})

const route=useRoute()
const auth=useAuthStore()
const order=useOrderStore()
const refs=useRefStore()
const menu=useMenuStore()
const hall=useHallStore()
const orderId=computed(()=>Number(route.params.id))
const busy=ref(false)
const error=ref('')
const payment=ref<number|null>(null)
const printer=usePrintStore()
const prepayMode=computed(()=>route.query.mode==='prepay')

const place=computed(()=>{
    if(!order.current){
        return ''
    }
    if(order.current.type==='delivery'){
        return 'Доставка'
    }
    const tableId=order.current.tableId
    if(tableId===null){
        return 'С собой'
    }
    for(const item of hall.halls){
        const found=item.tables.find((table)=>table.id===tableId)
        if(found){
            return 'Стол '+found.name
        }
    }
    return 'Стол'
})
const waiter=computed(()=>{
    if(auth.employee){
        return auth.employee.name
    }
    return ''
})

function localDocument(kind:OrderDocumentKind,payments:Payment[]):OrderDocument|null{
    const current=order.current
    if(!current){
        return null
    }
    let amount=0
    for(const item of payments){
        amount+=item.amount
    }
    if(kind==='receipt'){
        amount=current.total
    }
    let by=0
    let byName=''
    if(auth.employee){
        by=auth.employee.id
        byName=auth.employee.name
    }
    let title='Чек'
    if(kind==='prepay'){
        title='Предоплата'
    }
    return {id:0,orderId:current.id,orderNumber:current.number,kind,title,at:new Date().toISOString(),by,byName,amount,packageNo:null,seat:null,lines:current.lines.filter(item=>!item.deleted),payments,place:place.value}
}

async function printLast(kind:OrderDocumentKind,payments:Payment[]){
    let found:OrderDocument|null=null
    try{
        const list=await useApi().getOrderDocuments(orderId.value)
        for(const item of list){
            if(item.kind===kind){
                found=item
            }
        }
    }catch(caught){
        found=null
    }
    if(!found){
        found=localDocument(kind,payments)
    }
    if(found){
        found.place=place.value
        await printer.print(found)
    }
}

async function leave(){
    if(order.current&&order.current.type==='delivery'){
        await navigateTo('/delivery')
    }else{
        await navigateTo('/hall')
    }
}

async function pay(payments:Payment[]){
    busy.value=true
    error.value=''
    try{
        if(prepayMode.value){
            await order.prepay(payments)
            await printLast('prepay',payments)
            await back()
            busy.value=false
            return
        }
        await order.pay(payments)
        await printLast('receipt',payments)
        await leave()
    }catch(caught){
        if(caught instanceof ApiError&&caught.status===0){
            let kind:OrderDocumentKind='receipt'
            if(prepayMode.value){
                kind='prepay'
            }
            const document=localDocument(kind,payments)
            if(document){
                document.title=document.title+', офлайн'
                await printer.print(document)
            }
            order.clearPayments()
            await leave()
        }else if(caught instanceof Error){
            error.value=caught.message
        }else{
            error.value='Не удалось закрыть чек'
        }
    }
    busy.value=false
}

async function back(){
    await navigateTo('/order/'+orderId.value)
}

onMounted(async()=>{
    await Promise.all([refs.load(),menu.load(),order.open(orderId.value)])
    if(order.current&&order.current.status==='closed'){
        await back()
    }
    if(hall.halls.length===0){
        await hall.loadHalls().catch(()=>null)
    }
})
</script>

<template>
    <section v-if="order.current" class="rk-screen">
        <OrderReceipt v-model:payment="payment" :order="order.current" :locked="order.isLocked" :place="place" :waiter="waiter" pay-mode :payments="order.entered" :paid="order.enteredSum" :change="order.change"/>
        <PayPanel v-model:payment="payment" :total="order.due" :prepay="prepayMode" :prepaid="order.prepaidSum" :pay-types="refs.payTypes" :busy="busy" :error="error" @pay="pay" @back="back"/>
    </section>
    <section v-else class="rk-screen place-items-center" role="status"><p class="col-span-3 text-lg">{{error||'Загрузка…'}}</p></section>
</template>
