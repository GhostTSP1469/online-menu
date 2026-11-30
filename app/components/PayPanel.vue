<script setup lang="ts">
import type {PayType,Payment} from '~/types'

const props=withDefaults(defineProps<{total:number,payTypes:PayType[],busy:boolean,error?:string,prepay?:boolean,prepaid?:number}>(),{error:'',prepay:false,prepaid:0})
const emit=defineEmits<{pay:[payments:Payment[]],back:[]}>()
const payment=defineModel<number|null>('payment',{default:null})
const order=useOrderStore()
const amount=ref('')
const bills=[50,100,200,500,1000,5000]
const moneyFormatter=new Intl.NumberFormat('ru-RU',{minimumFractionDigits:2,maximumFractionDigits:2})

const paid=computed(()=>order.enteredSum)
const remaining=computed(()=>Math.max(0,Math.round((props.total-paid.value)*100)/100))
const change=computed(()=>Math.max(0,Math.round((paid.value-props.total)*100)/100))
const cashType=computed(()=>props.payTypes.find((item)=>item.kind==='cash'))
const cashLabel=computed(()=>{
    if(cashType.value){
        return 'Платеж '+cashType.value.name
    }
    return 'Платеж'
})

function money(value:number){
    return moneyFormatter.format(value).replace(',','.')
}

function dueOf(type:PayType){
    if(remaining.value>0){
        return money(remaining.value)
    }
    if(type.kind==='cash'&&change.value>0){
        return money(-change.value)
    }
    return money(0)
}

function add(type:PayType){
    let value=Number(amount.value)
    if(!amount.value){
        if(props.prepay){
            return
        }
        value=remaining.value
    }
    if(props.prepay&&value>remaining.value){
        value=remaining.value
    }
    amount.value=''
    if(remaining.value<=0||!(value>0)){
        return
    }
    order.addPayment(type,value)
}

function exact(){
    if(cashType.value){
        if(!props.prepay){
            amount.value=''
        }
        add(cashType.value)
    }
}

function bill(value:number){
    let base=Number(amount.value)
    if(!(base>0)){
        base=0
    }
    amount.value=String(base+value)
}

function onErase(wasEmpty:boolean){
    if(!wasEmpty||payment.value===null){
        return
    }
    order.removePayment(payment.value)
    payment.value=null
}

function removeAll(){
    order.clearPayments()
    payment.value=null
}

function close(){
    emit('pay',order.entered.slice())
}
</script>

<template>
    <section class="rk-span" aria-label="Оплата">
        <div class="relative min-h-0">
            <div class="rc-menu" role="group" aria-label="Виды оплаты">
                <button v-for="type in payTypes" :key="type.id" type="button" class="rk-key rk-curr" :aria-label="type.name" :disabled="busy" @click="add(type)">
                    <span>{{type.name}}</span>
                    <span>{{dueOf(type)}}</span>
                </button>
                <span v-if="payTypes.length%2===1" aria-hidden="true"></span>
                <button v-for="value in bills" :key="value" type="button" class="rk-key rk-key--pale" @click="bill(value)">{{value}}</button>
            </div>
            <p v-if="error" role="alert" class="rk-alert rk-alert--error absolute inset-x-0 bottom-0 z-10">{{error}}</p>
        </div>
        <div class="rk-col">
            <div class="rk-side__top">
                <span class="rk-key">не выбрано</span>
                <span class="rk-key" aria-hidden="true"></span>
            </div>
            <output v-if="remaining>0||change===0" class="rk-big" data-testid="pay-due"><span>Оплатить:</span><span>{{money(remaining)}}</span></output>
            <output v-else class="rk-big" data-testid="pay-due"><span>Сдача {{money(change)}}</span></output>
            <output class="rk-input" aria-label="Сумма"><span class="rk-input__value" :class="amount?'rk-input__value--on':''">{{amount}}</span></output>
            <NumPad v-model="amount" rk allow-dot :max-length="9" @erase="onErase"/>
            <div class="rk-fn">
                <button type="button" class="rk-key rk-key--func rk-key--xs" :disabled="!cashType||remaining<=0||busy||(prepay&&!amount)" @click="exact">{{cashLabel}}</button>
                <button type="button" class="rk-key rk-key--stop rk-key--xs" :disabled="order.entered.length===0||busy" @click="removeAll">Удалить оплаты</button>
                <button type="button" class="rk-key rk-key--func rk-key--xs" :disabled="change<=0||remaining>0||busy" @click="close">Дать сдачу</button>
                <button type="button" class="rk-key rk-key--stop rk-key--xs" :disabled="payment===null||busy" @click="onErase(true)">Удалить платёж</button>
            </div>
            <div class="rk-yesno">
                <button v-if="prepay" type="button" class="rk-key rk-key--go" aria-label="Внести предоплату" :disabled="paid<=0||busy" @click="close">✔</button>
                <button v-else type="button" class="rk-key rk-key--go" aria-label="Закрыть чек" :disabled="remaining>0||busy" @click="close">✔</button>
                <button type="button" class="rk-key rk-key--stop rk-key--go" aria-label="Назад к заказу" @click="emit('back')">✖</button>
            </div>
            <p v-if="prepay" class="rk-hint">Предоплата: введите сумму и выберите вид оплаты</p>
            <p v-else-if="prepaid>0" class="rk-hint">Режим оплаты, предоплачено {{money(prepaid)}}</p>
            <p v-else class="rk-hint">Режим оплаты</p>
        </div>
    </section>
</template>
