<script setup lang="ts">
import type {OrderLine,SplitItem} from '~/types'

const props=defineProps<{open:boolean,lines:OrderLine[],seats:number[],busy:boolean,initialMode?:'lines'|'seats'}>()
const emit=defineEmits<{close:[],split:[items:SplitItem[]],splitSeats:[seats:number[]]}>()
const amounts=ref<Record<number,number>>({})
const mode=ref<'lines'|'seats'>('lines')
const chosenSeats=ref<number[]>([])

const items=computed(()=>{
    const list:SplitItem[]=[]
    for(const line of props.lines){
        const qty=amounts.value[line.id]
        if(qty&&qty>0){
            list.push({lineId:line.id,qty})
        }
    }
    return list
})

watch(()=>props.open,(open)=>{
    if(open){
        amounts.value={}
        chosenSeats.value=[]
        mode.value='lines'
        if(props.initialMode==='seats'&&props.seats.length>1){
            mode.value='seats'
        }
    }
})

function qtyOf(line:OrderLine){
    const qty=amounts.value[line.id]
    if(qty){
        return qty
    }
    return 0
}

function change(line:OrderLine,step:number){
    const next=qtyOf(line)+step
    if(next<0||next>line.qty){
        return
    }
    amounts.value[line.id]=next
}

function toggleSeat(seat:number){
    const index=chosenSeats.value.indexOf(seat)
    if(index>=0){
        chosenSeats.value.splice(index,1)
    }else{
        chosenSeats.value.push(seat)
    }
}

function all(line:OrderLine){
    amounts.value[line.id]=line.qty
}
</script>

<template>
    <BaseDialog :open="open" title="Разбить заказ" @close="emit('close')">
        <div class="rc-seg" role="tablist" aria-label="Как разбить">
            <button type="button" role="tab" class="rc-btn min-h-12 flex-1" :class="mode==='lines'?'rc-btn--primary':'rc-btn--ghost'" :aria-selected="mode==='lines'" @click="mode='lines'">По позициям</button>
            <button type="button" role="tab" class="rc-btn min-h-12 flex-1" :class="mode==='seats'?'rc-btn--primary':'rc-btn--ghost'" :aria-selected="mode==='seats'" :disabled="seats.length<2" @click="mode='seats'">По местам</button>
        </div>
        <p class="text-sm text-text-muted">Выбранное уйдёт в новый заказ на этом же столе</p>
        <div v-if="mode==='seats'" class="grid grid-cols-4 gap-2">
            <TileButton class="items-center! justify-center! text-center!" v-for="seat in seats" :key="seat" :selected="chosenSeats.includes(seat)" @click="toggleSeat(seat)">Место {{seat}}</TileButton>
        </div>
        <ul v-else class="flex flex-col gap-1 max-h-96 overflow-auto">
            <li v-for="line in lines" :key="line.id" class="rc-panel flex items-center gap-2 px-3 py-1">
                <span class="flex-1 min-w-0">
                    <span class="font-semibold">{{line.name}}</span>
                    <span class="text-sm text-text-muted"> · в заказе {{line.qty}}</span>
                </span>
                <AppButton :aria-label="'Меньше: '+line.name" :disabled="qtyOf(line)===0" @click="change(line,-1)">−</AppButton>
                <output class="rc-lcd min-w-12 min-h-12 flex items-center justify-center text-xl font-bold" :aria-label="'Перенести: '+line.name">{{qtyOf(line)}}</output>
                <AppButton :aria-label="'Больше: '+line.name" :disabled="qtyOf(line)>=line.qty" @click="change(line,1)">+</AppButton>
                <AppButton variant="ghost" :aria-label="'Всё: '+line.name" @click="all(line)">Всё</AppButton>
            </li>
        </ul>
        <template #actions>
            <AppButton variant="ghost" @click="emit('close')">Отмена</AppButton>
            <AppButton v-if="mode==='seats'" class="rc-btn--go" :disabled="chosenSeats.length===0||busy" @click="emit('splitSeats',chosenSeats)">Разделить</AppButton>
            <AppButton v-else class="rc-btn--go" :disabled="items.length===0||busy" @click="emit('split',items)">Разделить</AppButton>
        </template>
    </BaseDialog>
</template>
