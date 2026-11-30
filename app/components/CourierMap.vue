<script setup lang="ts">
import type {Delivery} from '~/types'
import {deliveryStatusNames} from '~/stores/delivery'

type Pin={delivery:Delivery,x:number,y:number,color:string}
type Ring={id:number,name:string,radius:number}

const emit=defineEmits<{select:[id:number]}>()
const delivery=useDeliveryStore()
const palette=['#2f6fc0','#c0392b','#1d7a4c','#8e44ad','#d9822b','#16a0a0']
const idle='#7d8784'

const active=computed(()=>delivery.list.filter((item)=>item.type==='delivery'&&item.status!=='done'&&item.status!=='cancelled'))

const rings=computed(()=>{
    const list:Ring[]=[]
    const count=Math.max(1,delivery.zones.length)
    delivery.zones.forEach((zone,index)=>{
        list.push({id:zone.id,name:zone.name,radius:Math.round(16+(index+1)*(30/count))})
    })
    return list
})

function colorOf(courierId:number|null){
    if(courierId===null){
        return idle
    }
    const index=delivery.couriers.findIndex((item)=>item.id===courierId)
    if(index<0){
        return idle
    }
    return palette[index%palette.length]!
}

const pins=computed(()=>{
    const list:Pin[]=[]
    for(const item of active.value){
        const index=rings.value.findIndex((ring)=>ring.id===item.zoneId)
        let outer=46
        let inner=8
        if(index>=0){
            outer=rings.value[index]!.radius
            if(index>0){
                inner=rings.value[index-1]!.radius
            }
        }
        const angle=(item.id*137.5)%360*Math.PI/180
        const distance=(inner+outer)/2
        list.push({delivery:item,x:50+Math.cos(angle)*distance,y:50+Math.sin(angle)*distance,color:colorOf(item.courierId)})
    }
    return list
})

const crew=computed(()=>{
    const list=delivery.couriers.map((courier)=>({id:courier.id,name:courier.name,color:colorOf(courier.id),orders:active.value.filter((item)=>item.courierId===courier.id)}))
    list.push({id:0,name:'Без курьера',color:idle,orders:active.value.filter((item)=>item.courierId===null)})
    return list
})
</script>

<template>
    <div class="cmap flex-1 grid grid-cols-[minmax(0,1fr)_17rem] gap-4 p-4 min-h-0">
        <figure class="cmap__board min-h-0" aria-label="Схема зон доставки">
            <svg viewBox="0 0 100 100" class="cmap__svg" role="img" aria-label="Заказы в пути по зонам">
                <circle v-for="ring in [...rings].reverse()" :key="ring.id" cx="50" cy="50" :r="ring.radius" class="cmap__ring"/>
                <text v-for="ring in rings" :key="'t'+ring.id" x="50" :y="50-ring.radius+3" class="cmap__zone">{{ring.name}}</text>
                <g v-for="pin in pins" :key="pin.delivery.id" class="cmap__pin" tabindex="0" role="button" :aria-label="'Доставка '+pin.delivery.number+', '+deliveryStatusNames[pin.delivery.status]+', '+pin.delivery.address" @click="emit('select',pin.delivery.id)" @keydown.enter="emit('select',pin.delivery.id)">
                    <line x1="50" y1="50" :x2="pin.x" :y2="pin.y" :stroke="pin.color" class="cmap__route"/>
                    <circle :cx="pin.x" :cy="pin.y" r="3.2" :fill="pin.color"/>
                    <text :x="pin.x" :y="pin.y+1.1" class="cmap__num">{{pin.delivery.number}}</text>
                </g>
                <g class="cmap__home"><circle cx="50" cy="50" r="4"/><text x="50" y="51.3">Р</text></g>
            </svg>
            <figcaption class="cmap__note">Схема: ресторан в центре, кольца — зоны доставки. Без GPS, точки расставлены по зоне заказа.</figcaption>
        </figure>
        <aside class="flex flex-col gap-2 overflow-auto min-h-0" aria-label="Курьеры">
            <section v-for="item in crew" :key="item.id" class="cmap__crew">
                <h3 class="flex items-center gap-2 font-semibold"><span class="cmap__dot" :style="{background:item.color}"></span>{{item.name}}<span class="ml-auto dl-muted text-sm">{{item.orders.length}}</span></h3>
                <button v-for="order in item.orders" :key="order.id" type="button" class="cmap__order" @click="emit('select',order.id)">
                    <span>№ {{order.number}}</span>
                    <span class="truncate">{{order.zoneName}}</span>
                    <span class="dl-muted">{{deliveryStatusNames[order.status]}}</span>
                </button>
                <p v-if="item.orders.length===0" class="dl-muted text-sm">Нет заказов</p>
            </section>
        </aside>
    </div>
</template>
