<script setup lang="ts">
import type {KitchenTicket,OrderLine} from '~/types'
import {ApiError} from '~/types/api'

const props=defineProps<{ticket:KitchenTicket}>()
const emit=defineEmits<{error:[message:string]}>()
const kitchen=useKitchenStore()
const busy=ref(false)
const passed=computed(()=>kitchen.minutesPassed(props.ticket))
const left=computed(()=>kitchen.minutesLeft(props.ticket))
const late=computed(()=>kitchen.isLate(props.ticket))
const timeFormatter=new Intl.DateTimeFormat('ru-RU',{hour:'2-digit',minute:'2-digit',second:'2-digit'})
const sent=computed(()=>timeFormatter.format(new Date(props.ticket.sentAt)))
const place=computed(()=>{
    if(props.ticket.orderType==='delivery'){
        return 'Доставка'
    }
    return 'Стол '+props.ticket.tableName
})
const mark=computed(()=>{
    if(props.ticket.orderType==='delivery'){
        return 'Д'
    }
    return props.ticket.tableName
})
const lines=computed(()=>props.ticket.lines.filter((line)=>!line.deleted&&line.kitchenState!=='taken'))
const leftText=computed(()=>{
    if(left.value<0){
        return 'просрочено на '+Math.abs(left.value)+' мин'
    }
    return 'осталось '+left.value+' мин'
})

function waiting(line:OrderLine){
    return line.course>1&&!props.ticket.calledCourses.includes(line.course)
}

function stepName(line:OrderLine){
    if(line.kitchenState==='sent'){
        return 'В работу'
    }
    if(line.kitchenState==='started'){
        return 'Готово'
    }
    return 'Выдано'
}

async function run(action:()=>Promise<unknown>){
    busy.value=true
    try{
        await action()
    }catch(caught){
        if(caught instanceof ApiError&&caught.status===0){
            emit('error','Нет связи — действие в очереди')
        }else if(caught instanceof Error){
            emit('error',caught.message)
        }
    }
    busy.value=false
}

function next(line:OrderLine){
    const state=line.kitchenState
    if(state==='sent'){
        return run(()=>kitchen.start(line.id))
    }
    if(state==='started'){
        return run(()=>kitchen.ready(line.id))
    }
    return run(()=>kitchen.take(line.id))
}

function bump(){
    return run(()=>kitchen.bump(props.ticket))
}
</script>

<template>
    <article class="rc-ticket kds-ticket" :class="late?'rc-ticket--late kds-ticket--late':''" :aria-label="'Талон '+ticket.orderNumber+' пакет '+ticket.packageNo">
        <header class="kds-ticket__head">
            <span class="kds-ticket__table">{{mark}}</span>
            <span class="kds-ticket__times">
                <span>{{sent}}</span>
                <span :aria-label="'Прошло минут: '+passed">{{passed}} мин</span>
            </span>
            <span class="kds-ticket__no">{{ticket.orderNumber}}</span>
        </header>
        <p class="kds-ticket__sub">
            <span>{{place}} · № {{ticket.orderNumber}} · пакет {{ticket.packageNo}}</span>
            <span :class="late?'font-bold kds-late-text':''">{{leftText}}</span>
        </p>
        <ul class="flex flex-col">
            <li v-for="line in lines" :key="line.id" class="kds-line" :class="['kds-line--'+line.kitchenState,waiting(line)?'kds-line--wait':'']">
                <span class="kds-line__qty">{{line.qty}}</span>
                <span class="flex-1 min-w-0">
                    <span class="block font-medium">{{line.name}}</span>
                    <span v-for="modifier in line.modifiers" :key="modifier.modifierId" class="kds-line__mods">{{modifier.name}}</span>
                    <span v-if="line.course>1" class="kds-line__course">Подача {{line.course}}<template v-if="waiting(line)"> · ждёт подачи</template></span>
                </span>
                <button type="button" class="kds-act" :class="'kds-act--'+line.kitchenState" :disabled="busy" @click="next(line)">{{stepName(line)}}</button>
            </li>
        </ul>
        <footer class="kds-ticket__foot">
            <button type="button" class="kds-bump" :disabled="busy" @click="bump">Отдано</button>
            <span class="ml-auto">норма {{ticket.cookMinutes}} мин</span>
        </footer>
    </article>
</template>
