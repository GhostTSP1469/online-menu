import {defineStore} from 'pinia'
import {ref} from 'vue'
import type {Expense,PeriodQuery,PeriodReport} from '~/types'
import type {ExpenseInput} from '~/types/api'
import {useApi} from '~/api'
import {onChange} from '~/api/sync'

function startOfDay(date:Date){
    const result=new Date(date)
    result.setHours(0,0,0,0)
    return result
}

function endOfDay(date:Date){
    const result=new Date(date)
    result.setHours(23,59,59,999)
    return result
}

export function periodOf(kind:'today'|'week'|'month'):PeriodQuery{
    const now=new Date()
    const from=startOfDay(now)
    if(kind==='week'){
        from.setDate(from.getDate()-6)
    }
    if(kind==='month'){
        from.setDate(1)
    }
    return {from:from.toISOString(),to:endOfDay(now).toISOString()}
}

export const useManagerStore=defineStore('manager',()=>{
    const period=ref<PeriodQuery>(periodOf('month'))
    const expenses=ref<Expense[]>([])
    const report=ref<PeriodReport|null>(null)
    const loading=ref(false)

    async function loadExpenses(){
        expenses.value=await useApi().getExpenses(period.value)
    }

    async function loadReport(){
        report.value=await useApi().getPeriodReport(period.value)
    }

    async function load(query?:PeriodQuery){
        if(query){
            period.value=query
        }
        loading.value=true
        try{
            await loadExpenses()
            await loadReport()
        }finally{
            loading.value=false
        }
    }

    async function addExpense(data:ExpenseInput){
        const expense=await useApi().createExpense(data)
        await load()
        return expense
    }

    async function removeExpense(id:number){
        await useApi().deleteExpense(id)
        await load()
    }

    onChange(event=>{
        if(event.type==='expense'&&report.value){
            load()
        }
    })

    return {period,expenses,report,loading,load,loadExpenses,loadReport,addExpense,removeExpense}
})
