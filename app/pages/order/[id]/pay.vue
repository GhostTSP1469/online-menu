<script setup lang="ts">
import type {Payment} from '~/types'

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
const prepayMode=computed(()=>route.query.mode==='prepay')

const place=computed(()=>{
    if(!order.current){
        return ''
    }
    if(order.current.type==='delivery'){
        return 'Доставка'
    }
    const tableId=order.current.tableId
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

async function pay(payments:Payment[]){
    busy.value=true
    error.value=''
    try{
        if(prepayMode.value){
            await order.prepay(payments)
            await back()
            busy.value=false
            return
        }
        await order.pay(payments)
        if(order.current&&order.current.type==='delivery'){
            await navigateTo('/delivery')
        }else{
            await navigateTo('/hall')
        }
    }catch(caught){
        if(caught instanceof Error){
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
