<script setup lang="ts">
import type {Order,OrderLine,Payment} from '~/types'
import {lineTotal} from '~/stores/order'

const props=withDefaults(defineProps<{order:Order,locked:boolean,place?:string,waiter?:string,payMode?:boolean,payments?:Payment[],paid?:number,change?:number}>(),{place:'',waiter:'',payMode:false,payments:()=>[],paid:0,change:0})
const selected=defineModel<number|null>({default:null})
const payment=defineModel<number|null>('payment',{default:null})
const emit=defineEmits<{menu:[]}>()
const refs=useRefStore()
const menu=useMenuStore()
const body=ref<HTMLElement|null>(null)
const hidden=ref(false)
const now=ref(new Date())
const dateFormatter=new Intl.DateTimeFormat('ru-RU',{day:'2-digit',month:'2-digit',year:'numeric'})
const timeFormatter=new Intl.DateTimeFormat('ru-RU',{hour:'2-digit',minute:'2-digit'})
const moneyFormatter=new Intl.NumberFormat('ru-RU',{minimumFractionDigits:2,maximumFractionDigits:2})
let timer:ReturnType<typeof setInterval>|undefined

const manyCourses=computed(()=>props.order.lines.some((line)=>!line.deleted&&line.course>1))
const opened=computed(()=>new Date(props.order.openedAt))
const visibleLines=computed(()=>props.order.lines.filter((line)=>!hidden.value||!line.deleted))

const seatList=computed(()=>{
    const list:number[]=[]
    for(const line of props.order.lines){
        if(!line.deleted&&!list.includes(line.seat)){
            list.push(line.seat)
        }
    }
    list.sort((a,b)=>a-b)
    return list
})

const groups=computed(()=>{
    const result:{key:string,title:string,saved:boolean,code:string,lines:OrderLine[]}[]=[]
    if(seatList.value.length>1){
        for(const seat of seatList.value){
            const lines=byCourse(visibleLines.value.filter((line)=>line.seat===seat))
            result.push({key:'s'+seat,title:'Место '+seat,saved:lines.every((line)=>line.packageNo!==null),code:'место '+seat,lines})
        }
        return result
    }
    const numbers:number[]=[]
    for(const line of props.order.lines){
        if(line.packageNo!==null&&!numbers.includes(line.packageNo)){
            numbers.push(line.packageNo)
        }
    }
    numbers.sort((a,b)=>a-b)
    for(const packageNo of numbers){
        result.push({key:'p'+packageNo,title:categoryName(),saved:true,code:'пакет '+packageNo,lines:byCourse(visibleLines.value.filter((line)=>line.packageNo===packageNo))})
    }
    const unsent=visibleLines.value.filter((line)=>line.packageNo===null)
    if(unsent.length>0){
        result.push({key:'unsent',title:categoryName(),saved:false,code:'новый',lines:byCourse(unsent)})
    }
    return result
})

const firstLabel=computed(()=>{
    if(props.change>0){
        return 'Сдача:'
    }
    return 'Оплатить:'
})
const firstValue=computed(()=>{
    if(props.change>0){
        return -props.change
    }
    return props.order.total
})
const paidShown=computed(()=>{
    let sum=props.paid
    if(props.order.prepaid){
        for(const payment of props.order.prepaid){
            sum+=payment.amount
        }
    }
    return Math.round(sum*100)/100
})
const showCursor=computed(()=>!props.locked&&!props.payMode&&selected.value===null)

function categoryName(){
    if(props.order.type==='delivery'){
        return 'Доставка'
    }
    return 'Основная'
}

function byCourse(lines:OrderLine[]){
    return lines.slice().sort((a,b)=>a.course-b.course)
}

function waiting(line:OrderLine){
    return line.course>1&&!line.deleted&&!props.order.calledCourses.includes(line.course)
}

function reasonName(reasonId:number|null){
    const reason=refs.deleteReasons.find((item)=>item.id===reasonId)
    if(reason){
        return reason.name
    }
    return ''
}

function payName(id:number){
    const type=refs.payTypes.find((item)=>item.id===id)
    if(type){
        return type.name
    }
    return ''
}

function money(value:number){
    return moneyFormatter.format(value).replace(',','.')
}

function qtyOf(line:OrderLine){
    if(line.deleted){
        return '0.'
    }
    const dish=menu.dishById(line.dishId)
    if(dish&&dish.byWeight){
        return String(line.qty).replace('.',',')+' кг'
    }
    return line.qty+'.'
}

function sumOf(line:OrderLine){
    if(line.deleted){
        return money(0)
    }
    return money(lineTotal(line))
}

function dateOf(saved:boolean){
    if(saved){
        return dateFormatter.format(opened.value)
    }
    return dateFormatter.format(now.value)
}

function timeOf(saved:boolean){
    if(saved){
        return timeFormatter.format(opened.value)
    }
    return timeFormatter.format(now.value)
}

function rowClass(line:OrderLine){
    const list=['rk-row']
    if(line.packageNo!==null){
        list.push('rk-row--saved')
    }
    if(line.deleted){
        list.push('rk-row--deleted')
    }
    if(selected.value===line.id){
        list.push('rk-row--on')
    }
    return list
}

function choose(line:OrderLine){
    if(line.deleted||props.locked||props.payMode){
        return
    }
    if(selected.value===line.id){
        selected.value=null
    }else{
        selected.value=line.id
    }
}

function choosePayment(index:number){
    if(payment.value===index){
        payment.value=null
    }else{
        payment.value=index
    }
}

function scroll(step:number){
    const element=body.value
    if(!element){
        return
    }
    const list:OrderLine[]=[]
    for(const group of groups.value){
        for(const line of group.lines){
            if(!line.deleted){
                list.push(line)
            }
        }
    }
    if(props.locked||props.payMode||list.length===0){
        element.scrollBy({top:step*(element.clientHeight-21)})
        return
    }
    const row=element.querySelector('.rc-receipt__line')
    let size=1
    if(row&&row.clientHeight>0){
        size=Math.max(1,Math.floor((element.clientHeight-21)/row.clientHeight)-1)
    }
    const current=list.findIndex(line=>line.id===selected.value)
    let index=0
    if(current===-1){
        if(step>0){
            index=0
        }else{
            index=list.length-1
        }
    }else{
        index=Math.min(list.length-1,Math.max(0,current+step*size))
    }
    const target=list[index]
    if(!target){
        return
    }
    selected.value=target.id
    nextTick(()=>{
        const button=element.querySelector('[aria-pressed="true"].rc-receipt__line')
        if(button){
            button.scrollIntoView({block:'nearest'})
        }
    })
}

function onKey(event:KeyboardEvent){
    if(event.key!=='PageUp'&&event.key!=='PageDown'){
        return
    }
    const target=event.target
    if(target instanceof HTMLInputElement||target instanceof HTMLTextAreaElement){
        return
    }
    event.preventDefault()
    if(event.key==='PageUp'){
        scroll(-1)
    }else{
        scroll(1)
    }
}

onMounted(()=>{
    window.addEventListener('keydown',onKey)
    timer=setInterval(()=>{
        now.value=new Date()
    },10000)
})
onBeforeUnmount(()=>{
    window.removeEventListener('keydown',onKey)
    clearInterval(timer)
})
</script>

<template>
    <section class="rc-receipt h-full">
        <header class="rk-head">
            <NuxtLink to="/" class="rk-logo" aria-label="Главное меню"><img src="/favicon.svg" alt=""></NuxtLink>
            <div class="rk-head__info">
                <span>{{dateFormatter.format(opened)}} {{timeFormatter.format(opened)}}</span>
                <span>{{dateFormatter.format(now)}} {{timeFormatter.format(now).replace(':',' ')}}</span>
                <span class="flex justify-between gap-2"><span class="truncate">{{place}}, № {{order.number}}<template v-if="order.dining==='takeaway'">, с собой</template></span><span>*/{{order.guests}}</span></span>
            </div>
            <dl class="rk-head__sums">
                <dt>{{firstLabel}}</dt>
                <dd data-testid="order-total">{{money(firstValue)}}</dd>
                <dt>Оплачено:</dt>
                <dd>{{money(paidShown)}}</dd>
            </dl>
        </header>
        <div ref="body" class="rk-body">
            <div v-for="group in groups" :key="group.key">
                <h3 class="rk-svc" :class="group.saved?'rk-svc--saved':''">
                    <span>{{dateOf(group.saved)}}</span>
                    <span>{{timeOf(group.saved)}}</span>
                    <span class="rk-svc__cat"><span v-if="group.saved" class="rk-svc__state">Отправлено</span><span>{{group.title}}</span><span v-if="group.saved" class="rk-svc__state invisible">Отправлено</span></span>
                    <span class="rk-svc__waiter">{{waiter}}</span>
                    <span class="rk-svc__code">{{group.code}}</span>
                </h3>
                <ul>
                    <li v-for="(line,index) in group.lines" :key="line.id">
                        <p v-if="manyCourses&&(index===0||(group.lines[index-1]||line).course!==line.course)" class="rc-receipt__course">Подача {{line.course}}</p>
                        <button type="button" class="rc-receipt__line" :class="rowClass(line)" :disabled="line.deleted||locked||payMode" :aria-pressed="selected===line.id" @click="choose(line)">
                            <span class="rk-row__code">{{line.dishId}}</span>
                            <span class="rk-row__qty">{{qtyOf(line)}}</span>
                            <span class="rk-row__name">{{line.name}}<span v-if="seatList.length>1&&line.packageNo===null" class="rk-row__state">не подтверждено</span><span v-if="waiting(line)" class="rk-row__state">ждёт подачи</span><StatusBadge v-if="line.packageNo!==null&&!line.deleted" :state="line.kitchenState"/></span>
                            <span class="rk-row__sum min-w-16">{{sumOf(line)}}</span>
                            <span class="rk-row__seat"><template v-if="seatList.length>1">{{line.seat}}</template></span>
                        </button>
                        <p v-if="line.discount&&!line.deleted" class="rk-sub" :class="rowClass(line)" data-testid="line-discount">
                            <span class="rk-sub__arrow">▼</span>
                            <span></span>
                            <span>Скидка, {{line.discount.name}}</span>
                            <span class="rk-row__sum">−{{money(line.discountAmount)}}</span>
                            <span></span>
                        </p>
                        <p v-if="line.markup&&!line.deleted" class="rk-sub" :class="rowClass(line)" data-testid="line-markup">
                            <span class="rk-sub__arrow rk-sub__arrow--up">▲</span>
                            <span></span>
                            <span>Наценка, {{line.markup.name}}</span>
                            <span class="rk-row__sum">+{{money(line.markupAmount)}}</span>
                            <span></span>
                        </p>
                        <p v-if="line.deleted" class="rk-sub" :class="rowClass(line)">
                            <span></span>
                            <span class="pl-3.5">{{String(line.qty).replace('.',',')}}</span>
                            <span>Удалено: {{reasonName(line.deleteReasonId)}}</span>
                            <span></span>
                            <span></span>
                        </p>
                    </li>
                </ul>
            </div>
            <div v-if="order.discount||order.markup||order.taxAmount" class="rc-receipt__sums">
                <p class="rk-sub">
                    <span></span>
                    <span></span>
                    <span>Подытог</span>
                    <span class="rk-row__sum">{{money(order.subtotal)}}</span>
                    <span></span>
                </p>
                <p v-if="order.discount" class="rk-sub">
                    <span class="rk-sub__arrow">▼</span>
                    <span></span>
                    <span>Скидка, {{order.discount.name}}</span>
                    <span class="rk-row__sum">−{{money(order.discountAmount)}}</span>
                    <span></span>
                </p>
                <p v-if="order.markup" class="rk-sub">
                    <span class="rk-sub__arrow rk-sub__arrow--up">▲</span>
                    <span></span>
                    <span>Наценка, {{order.markup.name}}</span>
                    <span class="rk-row__sum">+{{money(order.markupAmount)}}</span>
                    <span></span>
                </p>
                <p v-if="order.taxAmount" class="rk-sub">
                    <span></span>
                    <span></span>
                    <span>Налог</span>
                    <span class="rk-row__sum">{{money(order.taxAmount)}}</span>
                    <span></span>
                </p>
            </div>
            <div v-if="showCursor" class="rk-cursor" aria-hidden="true"></div>
            <template v-if="locked||payMode">
                <h3 class="rk-svc rk-svc--saved">
                    <span>{{dateFormatter.format(now)}}</span>
                    <span>{{timeFormatter.format(now)}}</span>
                    <span class="rk-svc__cat"><span>{{categoryName()}}</span></span>
                    <span class="rk-svc__waiter">{{waiter}}</span>
                    <span class="rk-svc__code">счёт</span>
                </h3>
                <p class="rk-doc" :class="payMode?'rk-doc--on':''">
                    <span class="rk-doc__icon"></span>
                    <span class="text-right">{{money(order.total)}}</span>
                    <span class="pl-4">№ {{order.number}}</span>
                    <span><template v-if="locked">Пречек</template></span>
                    <span class="rk-row__sum">{{money(order.total)}}</span>
                    <span></span>
                </p>
                <ul v-if="payments.length>0" aria-label="Внесённые платежи">
                    <li v-for="(item,index) in payments" :key="index">
                        <button type="button" class="rk-pay" :class="payment===index?'rk-row--on':''" :aria-pressed="payment===index" :aria-label="'Платёж '+payName(item.payTypeId)+' '+money(item.amount)" @click="choosePayment(index)">
                            <span>Внесено</span>
                            <span>{{money(item.amount)}} <b>{{payName(item.payTypeId)}}</b></span>
                            <b class="text-right pr-1">{{money(item.amount)}}</b>
                            <span></span>
                        </button>
                    </li>
                </ul>
                <p v-else class="rk-sub rk-sub--empty">
                    <span></span>
                    <span class="col-span-2">0.00 Сом &nbsp; Расчёт чека</span>
                    <span class="rk-row__sum">0.00</span>
                    <span></span>
                </p>
            </template>
        </div>
        <div class="rk-foot">
            <button type="button" class="rk-key rk-key--func rk-key--tiny col-start-1 row-start-1" :aria-pressed="!hidden" @click="hidden=!hidden">Невидимые элементы</button>
            <button type="button" class="rk-key rk-key--grey col-start-2 row-start-1" @click="scroll(-1)">PgUp</button>
            <button type="button" class="rk-key rk-key--big rk-foot__big col-start-3 col-span-2" :disabled="payMode" @click="emit('menu')">Меню</button>
            <button type="button" class="rk-key rk-key--grey col-start-1 row-start-2" @click="scroll(1)">PgDn</button>
        </div>
    </section>
</template>
