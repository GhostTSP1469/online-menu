<script setup lang="ts">
import type {Order,SplitItem,DeleteReason} from '~/types'
import {lineTotal} from '~/stores/order'

const props=defineProps<{order:Order|null,reasons:DeleteReason[],busy:boolean}>()
const emit=defineEmits<{close:[],refund:[items:SplitItem[],reasonId:number]}>()
const amounts=ref<Record<number,number>>({})
const reasonId=ref<number|null>(null)
const moneyFormatter=new Intl.NumberFormat('ru-RU',{minimumFractionDigits:2,maximumFractionDigits:2})

watch(()=>props.order,(value)=>{
    amounts.value={}
    reasonId.value=null
    const first=props.reasons[0]
    if(value&&first){
        reasonId.value=first.id
    }
})

function returned(lineId:number){
    let qty=0
    if(props.order&&props.order.refunds){
        for(const item of props.order.refunds){
            for(const line of item.lines){
                if(line.lineId===lineId){
                    qty+=line.qty
                }
            }
        }
    }
    return qty
}

const rows=computed(()=>{
    if(!props.order){
        return []
    }
    return props.order.lines.filter(line=>!line.deleted).map(line=>({line,left:Math.round((line.qty-returned(line.id))*1000)/1000})).filter(row=>row.left>0)
})

const items=computed(()=>{
    const list:SplitItem[]=[]
    for(const row of rows.value){
        const qty=amounts.value[row.line.id]
        if(qty&&qty>0){
            list.push({lineId:row.line.id,qty})
        }
    }
    return list
})

const sum=computed(()=>{
    let total=0
    for(const item of items.value){
        const row=rows.value.find(entry=>entry.line.id===item.lineId)
        if(row){
            total+=lineTotal(row.line)/row.line.qty*item.qty
        }
    }
    return Math.round(total*100)/100
})

function qtyOf(id:number){
    const value=amounts.value[id]
    if(value){
        return value
    }
    return 0
}

function change(id:number,left:number,step:number){
    const next=Math.min(left,Math.max(0,qtyOf(id)+step))
    amounts.value={...amounts.value,[id]:next}
}

function all(){
    const next:Record<number,number>={}
    for(const row of rows.value){
        next[row.line.id]=row.left
    }
    amounts.value=next
}

function submit(){
    if(reasonId.value===null||items.value.length===0){
        return
    }
    emit('refund',items.value,reasonId.value)
}
</script>

<template>
    <BaseDialog :open="order!==null" :title="order?'Возврат по чеку № '+order.number:''" @close="emit('close')">
        <div class="flex flex-col gap-2 w-lg max-w-full">
            <p v-if="rows.length===0">По этому чеку уже всё возвращено</p>
            <div v-for="row in rows" :key="row.line.id" class="rf-row">
                <span class="rf-name">{{row.line.name}}<span class="rf-left">из {{row.left}}</span></span>
                <button type="button" class="rf-qty" :aria-label="'Меньше '+row.line.name" @click="change(row.line.id,row.left,-1)">−</button>
                <span class="rf-count">{{qtyOf(row.line.id)}}</span>
                <button type="button" class="rf-qty" :aria-label="'Больше '+row.line.name" @click="change(row.line.id,row.left,1)">+</button>
            </div>
            <label class="flex flex-col gap-1">
                <span class="rc-eyebrow">Причина</span>
                <select v-model="reasonId" class="rc-input" aria-label="Причина возврата">
                    <option v-for="item in reasons" :key="item.id" :value="item.id">{{item.name}}</option>
                </select>
            </label>
        </div>
        <template #actions>
            <AppButton :disabled="rows.length===0" @click="all">Весь чек</AppButton>
            <AppButton variant="danger" :disabled="busy||items.length===0||reasonId===null" @click="submit">Вернуть {{moneyFormatter.format(sum).replace(',','.')}}</AppButton>
            <AppButton @click="emit('close')">Отмена</AppButton>
        </template>
    </BaseDialog>
</template>
