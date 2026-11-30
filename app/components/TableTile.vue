<script setup lang="ts">
import type {Table} from '~/types'

const props=defineProps<{table:Table,picked?:boolean}>()
const emit=defineEmits<{select:[id:number]}>()
const hall=useHallStore()
const status=computed(()=>hall.tableStatus(props.table.id))
const orders=computed(()=>hall.ordersOfTable(props.table.id))
const statusNames={free:'свободен',busy:'занят',mine:'мой',precheck:'пречек'}
const position=computed(()=>({left:props.table.x+'%',top:props.table.y+'%',width:props.table.w+'%',height:props.table.h+'%'}))
const sum=computed(()=>orders.value.reduce((acc,order)=>acc+order.total,0))
const guests=computed(()=>orders.value.reduce((acc,order)=>acc+order.guests,0))
const round=computed(()=>props.table.seats<=2)

const chairs=computed(()=>{
    const seats=Math.max(0,props.table.seats)
    let side=0
    if(seats>=6){
        side=1
    }
    const rest=seats-side*2
    const top=Math.ceil(rest/2)
    return {top,bottom:rest-top,left:side,right:side}
})

const seatsText=computed(()=>{
    const count=props.table.seats
    const last=count%10
    const lastTwo=count%100
    if(last===1&&lastTwo!==11){
        return count+' место'
    }
    if(last>=2&&last<=4&&(lastTwo<12||lastTwo>14)){
        return count+' места'
    }
    return count+' мест'
})

const label=computed(()=>{
    let text='Стол '+props.table.name+', '+statusNames[status.value]+', '+seatsText.value
    if(orders.value.length>0){
        text=text+', заказов '+orders.value.length+', гостей '+guests.value
    }
    return text
})
</script>

<template>
    <button type="button" class="rs-tbl" :class="['rs-tbl--'+status,{'rs-tbl--picked':picked,'rs-tbl--round':round}]" :style="position" :aria-label="label" @click="emit('select',table.id)">
        <span class="rs-tbl__side rs-tbl__side--top" aria-hidden="true"><i v-for="n in chairs.top" :key="n" class="rs-tbl__chair"></i></span>
        <span class="rs-tbl__side rs-tbl__side--left" aria-hidden="true"><i v-for="n in chairs.left" :key="n" class="rs-tbl__chair"></i></span>
        <span class="rs-tbl__top">
            <span class="rs-tbl__num">{{table.name}}</span>
            <template v-if="orders.length>0">
                <AppMoney :value="sum" class="rs-tbl__sum"/>
                <span class="rs-tbl__meta">гостей {{guests}}<template v-if="orders.length>1"> · заказов {{orders.length}}</template></span>
            </template>
            <span v-else class="rs-tbl__meta">{{seatsText}}</span>
        </span>
        <span class="rs-tbl__side rs-tbl__side--right" aria-hidden="true"><i v-for="n in chairs.right" :key="n" class="rs-tbl__chair"></i></span>
        <span class="rs-tbl__side rs-tbl__side--bottom" aria-hidden="true"><i v-for="n in chairs.bottom" :key="n" class="rs-tbl__chair"></i></span>
    </button>
</template>
