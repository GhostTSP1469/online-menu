<script setup lang="ts">
import type {KitchenTicket,OrderLine} from '~/types'

type PassLine={line:OrderLine,station:string}
type PassOrder={orderId:number,orderNumber:number,tableName:string,delivery:boolean,lines:PassLine[],ready:number}

const props=defineProps<{tickets:KitchenTicket[]}>()
const emit=defineEmits<{error:[message:string]}>()
const kitchen=useKitchenStore()
const busyId=ref<number|null>(null)
const stateNames:Record<string,string>={new:'ждёт',sent:'ждёт',started:'готовится',ready:'готово',taken:'выдано'}

const orders=computed(()=>{
    const list:PassOrder[]=[]
    for(const ticket of props.tickets){
        let found=list.find(item=>item.orderId===ticket.orderId)
        if(!found){
            found={orderId:ticket.orderId,orderNumber:ticket.orderNumber,tableName:ticket.tableName,delivery:ticket.orderType==='delivery',lines:[],ready:0}
            list.push(found)
        }
        for(const line of ticket.lines){
            if(line.deleted||line.kitchenState==='taken'||found.lines.some(item=>item.line.id===line.id)){
                continue
            }
            let station=''
            if(ticket.stationId!==null){
                station=kitchen.stationName(ticket.stationId)
            }
            found.lines.push({line,station})
            if(line.kitchenState==='ready'){
                found.ready++
            }
        }
    }
    return list.filter(item=>item.lines.length>0)
})

function placeOf(order:PassOrder){
    if(order.delivery){
        return 'Доставка'
    }
    return 'Стол '+order.tableName
}

async function give(order:PassOrder){
    busyId.value=order.orderId
    try{
        for(const item of order.lines){
            if(item.line.kitchenState==='ready'){
                await kitchen.take(item.line.id)
            }
        }
    }catch(caught){
        if(caught instanceof Error){
            emit('error',caught.message)
        }
    }
    busyId.value=null
}
</script>

<template>
    <div class="kds-cols">
        <article v-for="order in orders" :key="order.orderId" class="kds-ticket kds-pass" :class="order.ready===order.lines.length?'kds-pass--full':''" :aria-label="'Сборка заказа '+order.orderNumber">
            <header class="kds-ticket__head">
                <span class="kds-ticket__table">{{placeOf(order)}}</span>
                <span class="kds-ticket__times"><span>готово {{order.ready}} из {{order.lines.length}}</span></span>
                <span class="kds-ticket__no">{{order.orderNumber}}</span>
            </header>
            <ul class="flex flex-col">
                <li v-for="item in order.lines" :key="item.line.id" class="kds-line" :class="'kds-line--'+item.line.kitchenState">
                    <span class="kds-line__qty">{{item.line.qty}}</span>
                    <span class="flex-1 min-w-0">
                        <span class="block font-medium">{{item.line.name}}</span>
                        <span v-if="item.station" class="kds-line__mods">{{item.station}}</span>
                    </span>
                    <span class="kds-pass__state" :class="'kds-pass__state--'+item.line.kitchenState">{{stateNames[item.line.kitchenState]}}</span>
                </li>
            </ul>
            <footer class="kds-ticket__foot">
                <button type="button" class="kds-bump" :disabled="order.ready===0||busyId!==null" @click="give(order)">{{order.ready===order.lines.length?'Выдать заказ':'Выдать готовое'}}</button>
            </footer>
        </article>
    </div>
</template>
