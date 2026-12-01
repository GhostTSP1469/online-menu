import {defineStore} from 'pinia'
import {ref,computed} from 'vue'
import type {Hall,Order,TableStatus} from '~/types'
import {useApi} from '~/api'
import {onChange} from '~/api/sync'
import {useAuthStore} from './auth'

export const useHallStore=defineStore('hall',()=>{
    const halls=ref<Hall[]>([])
    const orders=ref<Order[]>([])
    const currentHallId=ref<number|null>(null)
    const loading=ref(false)

    async function loadOrders(){
        orders.value=await useApi().getOpenOrders()
    }

    async function loadHalls(){
        halls.value=await useApi().getHalls()
    }

    async function load(){
        loading.value=true
        try{
            const api=useApi()
            halls.value=await api.getHalls()
            await loadOrders()
            if(currentHallId.value===null&&halls.value.length){
                currentHallId.value=halls.value[0]!.id
            }
        }finally{
            loading.value=false
        }
    }

    function ordersOfTable(tableId:number){
        return orders.value.filter(item=>item.tableId===tableId&&item.status!=='closed')
    }

    function tableStatus(tableId:number):TableStatus{
        const list=ordersOfTable(tableId)
        if(!list.length){
            return 'free'
        }
        if(list.some(item=>item.status==='precheck')){
            return 'precheck'
        }
        const auth=useAuthStore()
        if(auth.employee){
            const myId=auth.employee.id
            if(list.some(item=>item.waiterId===myId)){
                return 'mine'
            }
        }
        return 'busy'
    }

    onChange(event=>{
        if(event.type==='order'&&halls.value.length){
            loadOrders()
        }
        if(event.type==='refs'&&(event.kind==='halls'||event.kind==='tables')&&halls.value.length){
            loadHalls()
        }
    })

    const takeaway=computed(()=>orders.value.filter(item=>item.tableId===null&&item.type!=='delivery'&&item.status!=='closed'))

    return {halls,orders,takeaway,currentHallId,loading,load,loadHalls,loadOrders,ordersOfTable,tableStatus}
})
