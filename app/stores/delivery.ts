import {defineStore} from 'pinia'
import {ref,computed} from 'vue'
import type {Delivery,DeliveryStatus,DeliveryType,DeliveryZone,Employee,Customer,CourierSummary,CancelReason} from '~/types'
import type {DeliveryInput,DeliveryUpdate} from '~/types/api'
import {useApi} from '~/api'
import {onChange} from '~/api/sync'

export const deliveryStatusNames:Record<DeliveryStatus,string>={
    new:'Новый',
    accepted:'Принят',
    confirmed:'Подтверждён',
    to_kitchen:'Передан на кухню',
    cooking:'Готовится',
    cooked:'Приготовлен',
    assembling:'Комплектуется',
    assembled:'Скомплектован',
    courier:'У курьера',
    on_way:'В пути',
    delivered:'Доставлен',
    done:'Выполнен',
    cancelled:'Отменён'
}

export const deliveryStatusOrder:DeliveryStatus[]=['new','accepted','confirmed','to_kitchen','cooking','cooked','assembling','assembled','courier','on_way','delivered','done']

const optionalStatuses:DeliveryStatus[]=['accepted','confirmed','delivered']
const courierStatuses:DeliveryStatus[]=['courier','on_way','delivered']

export function deliveryNextStatuses(status:DeliveryStatus,type:DeliveryType){
    const result:DeliveryStatus[]=[]
    if(status==='done'||status==='cancelled'){
        return result
    }
    for(let index=deliveryStatusOrder.indexOf(status)+1;index<deliveryStatusOrder.length;index++){
        const next=deliveryStatusOrder[index]!
        if(type==='pickup'&&courierStatuses.includes(next)){
            continue
        }
        result.push(next)
        if(!optionalStatuses.includes(next)){
            break
        }
    }
    result.push('cancelled')
    return result
}

export const payKindNames:Record<string,string>={
    cash:'Наличные',
    card:'Карта курьеру',
    online:'Онлайн'
}

export function deliveryChange(delivery:Delivery){
    if(delivery.payKind!=='cash'||delivery.changeFrom===null){
        return 0
    }
    return Math.max(0,Math.round((delivery.changeFrom-delivery.total)*100)/100)
}

export const useDeliveryStore=defineStore('delivery',()=>{
    const list=ref<Delivery[]>([])
    const activeOnly=ref(true)
    const current=ref<Delivery|null>(null)
    const zones=ref<DeliveryZone[]>([])
    const couriers=ref<Employee[]>([])
    const cancelReasons=ref<CancelReason[]>([])
    const customers=ref<Customer[]>([])
    const history=ref<Delivery[]>([])
    const loaded=ref(false)

    const byStatus=computed(()=>{
        const result:Record<DeliveryStatus,Delivery[]>={new:[],accepted:[],confirmed:[],to_kitchen:[],cooking:[],cooked:[],assembling:[],assembled:[],courier:[],on_way:[],delivered:[],done:[],cancelled:[]}
        for(const item of list.value){
            result[item.status].push(item)
        }
        return result
    })

    function zoneOf(id:number){
        const found=zones.value.find(item=>item.id===id)
        if(found){
            return found
        }
        return null
    }

    async function loadRefs(){
        zones.value=await useApi().getDeliveryZones()
        couriers.value=await useApi().getCouriers()
        cancelReasons.value=await useApi().getDeliveryCancelReasons()
    }

    async function loadList(active?:boolean){
        if(active!==undefined){
            activeOnly.value=active
        }
        list.value=await useApi().getDeliveries({active:activeOnly.value})
    }

    async function load(){
        await loadRefs()
        await loadList()
        loaded.value=true
    }

    async function open(id:number){
        current.value=await useApi().getDelivery(id)
        return current.value
    }

    async function searchCustomers(text:string){
        if(text.trim().length<2){
            customers.value=[]
            return customers.value
        }
        customers.value=await useApi().findCustomers(text)
        return customers.value
    }

    async function findByPhone(phone:string){
        if(phone.replace(/\D/g,'').length<7){
            return null
        }
        return useApi().findCustomerByPhone(phone)
    }

    async function loadHistory(customerId:number){
        history.value=await useApi().getCustomerHistory(customerId)
        return history.value
    }

    async function create(data:DeliveryInput){
        current.value=await useApi().createDelivery(data)
        await loadList()
        return current.value
    }

    async function update(id:number,data:DeliveryUpdate){
        current.value=await useApi().updateDelivery(id,data)
        await loadList()
        return current.value
    }

    async function setStatus(id:number,status:DeliveryStatus,cancelReasonId?:number){
        current.value=await useApi().setDeliveryStatus(id,status,cancelReasonId)
        await loadList()
        return current.value
    }

    async function cancel(id:number,cancelReasonId:number){
        return setStatus(id,'cancelled',cancelReasonId)
    }

    async function assign(id:number,courierId:number|null){
        current.value=await useApi().assignCourier(id,courierId)
        await loadList()
        return current.value
    }

    onChange(async event=>{
        if(event.type==='delivery'&&loaded.value){
            await loadList()
            if(current.value&&current.value.id===event.id){
                current.value=await useApi().getDelivery(event.id)
            }
        }
        if(event.type==='refs'&&(event.kind==='deliveryZones'||event.kind==='employees')&&zones.value.length){
            await loadRefs()
        }
    })

    return {list,activeOnly,current,zones,couriers,cancelReasons,cancel,customers,history,byStatus,zoneOf,load,loadRefs,loadList,open,searchCustomers,findByPhone,loadHistory,create,update,setStatus,assign}
})

export const useCourierStore=defineStore('courier',()=>{
    const summary=ref<CourierSummary>({active:[],done:[],cancelled:[],cashCollected:0})
    const available=ref<Delivery[]>([])
    const loaded=ref(false)

    const inWork=computed(()=>summary.value.active)

    const finished=computed(()=>{
        const list=summary.value.done.slice()
        for(const item of summary.value.cancelled){
            list.push(item)
        }
        return list
    })

    async function load(){
        summary.value=await useApi().getMyDeliveries()
        available.value=await useApi().getAvailableDeliveries()
        loaded.value=true
        return summary.value
    }

    async function take(id:number){
        await useApi().takeDelivery(id)
        await load()
    }

    async function onWay(id:number){
        await useApi().setDeliveryStatus(id,'on_way')
        await load()
    }

    async function delivered(id:number){
        await useApi().setDeliveryStatus(id,'delivered')
        await load()
    }

    async function done(id:number){
        await useApi().setDeliveryStatus(id,'done')
        await load()
    }

    async function reload(){
        try{
            await load()
        }catch{
            loaded.value=false
        }
    }

    onChange(event=>{
        if(event.type==='delivery'&&loaded.value){
            reload()
        }
    })

    return {summary,available,inWork,finished,load,take,onWay,delivered,done}
})
