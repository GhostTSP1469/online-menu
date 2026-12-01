<script setup lang="ts">
import type {Payment,PayType,OrderDocument} from '~/types'
import {ApiError} from '~/types/api'
import {useApi} from '~/api'

definePageMeta({chrome:'own'})

const route=useRoute()
const auth=useAuthStore()
const order=useOrderStore()
const refs=useRefStore()
const hall=useHallStore()
const printer=usePrintStore()
const cash=ref('')
const error=ref('')
const busy=ref(false)
const done=ref<{change:number,note:string}|null>(null)
const orderId=computed(()=>Number(route.query.id))
const moneyFormatter=new Intl.NumberFormat('ru-RU',{minimumFractionDigits:2,maximumFractionDigits:2})

const due=computed(()=>order.due)
const typed=computed(()=>{
    const value=Number(cash.value.replace(',','.'))
    if(value>0){
        return value
    }
    return 0
})
const quick=computed(()=>{
    const list:number[]=[due.value]
    for(const step of [10,50,100,500,1000]){
        const value=Math.ceil(due.value/step)*step
        if(value>due.value&&!list.includes(value)){
            list.push(value)
        }
    }
    return list.slice(0,4)
})
const place=computed(()=>{
    if(!order.current||order.current.tableId===null){
        return 'С собой'
    }
    for(const item of hall.halls){
        const found=item.tables.find(table=>table.id===order.current!.tableId)
        if(found){
            return 'Стол '+found.name
        }
    }
    return 'Стол'
})

function money(value:number){
    return moneyFormatter.format(value).replace(',','.')
}

function press(key:string){
    if(key==='.'&&cash.value.includes('.')){
        return
    }
    if(cash.value.length>=9){
        return
    }
    cash.value=cash.value+key
}

function erase(){
    cash.value=cash.value.slice(0,-1)
}

function localDocument(payments:Payment[]):OrderDocument|null{
    const current=order.current
    if(!current){
        return null
    }
    let by=0
    let byName=''
    if(auth.employee){
        by=auth.employee.id
        byName=auth.employee.name
    }
    return {id:0,orderId:current.id,orderNumber:current.number,kind:'receipt',title:'Чек, офлайн',at:new Date().toISOString(),by,byName,amount:current.total,packageNo:null,seat:null,lines:current.lines.filter(line=>!line.deleted),payments,place:place.value,tax:current.taxAmount}
}

async function printReceipt(payments:Payment[]){
    let found:OrderDocument|null=null
    try{
        const list=await useApi().getOrderDocuments(orderId.value)
        found=list.filter(item=>item.kind==='receipt').pop()||null
    }catch(caught){
        found=null
    }
    if(!found){
        found=localDocument(payments)
    }
    if(found){
        found.place=place.value
        await printer.print(found)
    }
}

async function payWith(type:PayType){
    if(busy.value){
        return
    }
    let amount=due.value
    if(type.kind==='cash'&&typed.value>0){
        amount=typed.value
    }
    if(amount<due.value){
        error.value='Сумма меньше, чем к оплате'
        return
    }
    const payments:Payment[]=[{payTypeId:type.id,amount:Math.round(amount*100)/100}]
    const change=Math.max(0,Math.round((amount-due.value)*100)/100)
    busy.value=true
    error.value=''
    try{
        await order.pay(payments)
        await printReceipt(payments)
        done.value={change,note:''}
    }catch(caught){
        if(caught instanceof ApiError&&caught.status===0){
            const document=localDocument(payments)
            if(document){
                await printer.print(document)
            }
            done.value={change,note:'Нет связи: оплата сохранена и уйдёт, когда появится сеть'}
        }else if(caught instanceof Error){
            error.value=caught.message
        }
    }
    busy.value=false
}

async function newSale(){
    try{
        localStorage.removeItem('rc-lv-ticket')
    }catch(caught){
        error.value=''
    }
    order.close()
    await navigateTo('/sale')
}

async function back(){
    await navigateTo('/sale?id='+orderId.value)
}

onMounted(async()=>{
    await Promise.all([refs.load(),hall.load(),order.open(orderId.value).catch(()=>null)])
    if(!order.current||order.current.status==='closed'){
        await navigateTo('/sale')
    }
})
</script>

<template>
    <section class="lv-screen">
        <header class="lv-bar">
            <button type="button" class="lv-bar__icon" aria-label="Назад к чеку" :disabled="done!==null" @click="back">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12H4M10 6l-6 6 6 6"/></svg>
            </button>
            <h1 class="lv-bar__title">{{done?'Оплачено':'Оплата'}}</h1>
        </header>
        <div v-if="done" class="lv-done">
            <div class="lv-done__card">
                <p class="lv-done__label">Сдача</p>
                <p class="lv-done__sum">{{money(done.change)}}</p>
                <p v-if="done.note" class="lv-done__note" role="status">{{done.note}}</p>
                <button type="button" class="lv-btn lv-btn--pay lv-done__new" @click="newSale">Новая продажа</button>
            </div>
        </div>
        <div v-else-if="order.current" class="lv-pay">
            <div class="lv-pay__main">
                <p class="lv-pay__place">Чек № {{order.current.number}}, {{place}}</p>
                <p class="lv-pay__due">{{money(due)}}</p>
                <p class="lv-pay__caption">Общая сумма к оплате</p>
                <label class="lv-pay__field">
                    <span>Получено наличными</span>
                    <output>{{cash||money(due)}}</output>
                </label>
                <div class="lv-pay__quick">
                    <button v-for="item in quick" :key="item" type="button" class="lv-btn lv-btn--light" @click="cash=String(item)">{{money(item)}}</button>
                </div>
                <p v-if="error" role="alert" class="lv-error">{{error}}</p>
                <div class="lv-pay__types">
                    <button v-for="type in refs.payTypes" :key="type.id" type="button" class="lv-btn lv-btn--pay" :disabled="busy" @click="payWith(type)">{{type.name}}</button>
                </div>
            </div>
            <div class="lv-pad" aria-label="Цифры">
                <button v-for="key in ['7','8','9','4','5','6','1','2','3','.','0']" :key="key" type="button" class="lv-pad__key" @click="press(key)">{{key}}</button>
                <button type="button" class="lv-pad__key" aria-label="Стереть" @click="erase">⌫</button>
            </div>
        </div>
    </section>
</template>
