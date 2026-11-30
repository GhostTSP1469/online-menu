import {defineStore} from 'pinia'
import {ref,computed} from 'vue'
import type {Shift,ShiftReport,CashShift} from '~/types'
import {useApi} from '~/api'
import {onChange} from '~/api/sync'

export const useShiftStore=defineStore('shift',()=>{
    const current=ref<Shift|null>(null)
    const cash=ref<CashShift|null>(null)
    const xReport=ref<ShiftReport|null>(null)
    const zReports=ref<ShiftReport[]>([])
    const generalReports=ref<ShiftReport[]>([])
    const loaded=ref(false)

    const isOpen=computed(()=>current.value!==null)
    const isCashOpen=computed(()=>cash.value!==null)
    const canStartOrder=computed(()=>true)

    async function load(){
        const api=useApi()
        current.value=await api.getCurrentShift()
        cash.value=await api.getCashShift()
        loaded.value=true
        return current.value
    }

    async function open(startCash?:number){
        current.value=await useApi().openShift(startCash)
        cash.value=await useApi().getCashShift()
        return current.value
    }

    async function cashIn(amount:number,comment:string){
        current.value=await useApi().cashMove('in',amount,comment)
        cash.value=await useApi().getCashShift()
    }

    async function cashOut(amount:number,comment:string){
        current.value=await useApi().cashMove('out',amount,comment)
        cash.value=await useApi().getCashShift()
    }

    async function loadX(){
        xReport.value=await useApi().getXReport()
        return xReport.value
    }

    async function closeCash(){
        const report=await useApi().closeCashShift()
        cash.value=null
        zReports.value.unshift(report)
        return report
    }

    async function closeGeneral(){
        const report=await useApi().closeGeneralShift()
        xReport.value=null
        generalReports.value.unshift(report)
        await load()
        return report
    }

    async function close(){
        return closeGeneral()
    }

    async function loadZ(){
        zReports.value=await useApi().getZReports()
    }

    async function loadGeneral(){
        generalReports.value=await useApi().getGeneralReports()
    }

    onChange(event=>{
        if(event.type==='shift'&&loaded.value){
            load()
        }
    })

    return {current,cash,xReport,zReports,generalReports,isOpen,isCashOpen,canStartOrder,load,open,cashIn,cashOut,loadX,closeCash,closeGeneral,close,loadZ,loadGeneral}
})
