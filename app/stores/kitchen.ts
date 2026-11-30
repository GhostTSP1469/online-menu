import {defineStore} from 'pinia'
import {ref,computed} from 'vue'
import type {KitchenTicket,KitchenState,KitchenStation} from '~/types'
import {useApi} from '~/api'
import {onChange} from '~/api/sync'
import {useAuthStore} from './auth'

export const useKitchenStore=defineStore('kitchen',()=>{
    const tickets=ref<KitchenTicket[]>([])
    const loaded=ref(false)
    const stations=ref<KitchenStation[]>([])
    const stationId=ref<number|null>(null)
    const stationChosen=ref(false)
    const now=ref(Date.now())
    const lastBumped=ref<KitchenTicket|null>(null)
    let timer:ReturnType<typeof setInterval>|null=null

    function defaultStation(){
        const auth=useAuthStore()
        if(auth.employee&&auth.employee.stationId!==undefined){
            return auth.employee.stationId
        }
        return null
    }

    function startTimer(){
        if(timer===null&&typeof window!=='undefined'){
            timer=setInterval(()=>{
                now.value=Date.now()
            },15000)
        }
    }

    async function loadStations(){
        stations.value=await useApi().getKitchenStations()
    }

    async function load(station?:number|null){
        if(station!==undefined){
            stationId.value=station
            stationChosen.value=true
        }
        if(!stationChosen.value){
            stationId.value=defaultStation()
            stationChosen.value=true
        }
        if(!stations.value.length){
            await loadStations()
        }
        tickets.value=await useApi().getKitchenQueue(stationId.value)
        now.value=Date.now()
        loaded.value=true
        startTimer()
    }

    function setStation(station:number|null){
        return load(station)
    }

    async function setState(lineId:number,state:KitchenState){
        await useApi().setLineKitchenState(lineId,state)
        await load()
    }

    function start(lineId:number){
        return setState(lineId,'started')
    }

    function ready(lineId:number){
        return setState(lineId,'ready')
    }

    function take(lineId:number){
        return setState(lineId,'taken')
    }

    async function bump(ticket:KitchenTicket){
        const result=await useApi().bumpTicket({orderId:ticket.orderId,packageNo:ticket.packageNo,stationId:stationId.value})
        lastBumped.value=result
        await load()
        return result
    }

    async function recall(){
        const result=await useApi().recallTicket(stationId.value)
        lastBumped.value=null
        await load()
        return result
    }

    function minutesPassed(ticket:KitchenTicket){
        return Math.max(0,Math.floor((now.value-new Date(ticket.sentAt).getTime())/60000))
    }

    function minutesLeft(ticket:KitchenTicket){
        return Math.ceil((new Date(ticket.dueAt).getTime()-now.value)/60000)
    }

    function isLate(ticket:KitchenTicket){
        if(!ticket.lines.some(item=>item.kitchenState==='sent'||item.kitchenState==='started')){
            return false
        }
        return now.value>new Date(ticket.dueAt).getTime()
    }

    const lateCount=computed(()=>tickets.value.filter(isLate).length)

    function stationName(id:number|null){
        const found=stations.value.find(item=>item.id===id)
        if(found){
            return found.name
        }
        return 'Все цеха'
    }

    onChange(event=>{
        if(event.type==='kitchen'&&loaded.value){
            load()
        }
    })

    return {tickets,loaded,stations,stationId,now,lastBumped,lateCount,load,loadStations,setStation,start,ready,take,bump,recall,minutesPassed,minutesLeft,isLate,stationName}
})
