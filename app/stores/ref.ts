import {defineStore} from 'pinia'
import {ref} from 'vue'
import type {DeleteReason,PayType,Discount,Markup,ReasonSituation,Tax} from '~/types'
import {useApi} from '~/api'
import {onChange} from '~/api/sync'

export const useRefStore=defineStore('ref',()=>{
    const deleteReasons=ref<DeleteReason[]>([])
    const payTypes=ref<PayType[]>([])
    const discounts=ref<Discount[]>([])
    const expenseCategories=ref<string[]>([])
    const markups=ref<Markup[]>([])
    const taxes=ref<Tax[]>([])
    const loaded=ref(false)

    async function load(){
        const api=useApi()
        deleteReasons.value=await api.getDeleteReasons()
        payTypes.value=await api.getPayTypes()
        discounts.value=await api.getDiscounts()
        markups.value=await api.getMarkups()
        expenseCategories.value=await api.getExpenseCategories()
        taxes.value=await api.getTaxes()
        loaded.value=true
    }

    function reasonsFor(situation:ReasonSituation){
        if(situation==='printed'){
            return deleteReasons.value.filter(item=>item.forPrinted)
        }
        if(situation==='precheck'){
            return deleteReasons.value.filter(item=>item.forPrecheck)
        }
        return deleteReasons.value.filter(item=>item.forUnprinted)
    }

    onChange(event=>{
        if(event.type==='refs'&&loaded.value&&(event.kind==='deleteReasons'||event.kind==='payTypes'||event.kind==='discounts'||event.kind==='markups'||event.kind==='taxes')){
            load()
        }
    })

    return {taxes,deleteReasons,payTypes,discounts,markups,expenseCategories,load,reasonsFor}
})
