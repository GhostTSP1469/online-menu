<script setup lang="ts">
import type {AppliedDiscount,Discount,OrderLine} from '~/types'

const props=defineProps<{open:boolean,applied:AppliedDiscount|null,line:OrderLine|null,busy:boolean}>()
const emit=defineEmits<{close:[],choose:[id:number,lineId:number|null],remove:[lineId:number|null]}>()
const refs=useRefStore()
const scope=ref<'order'|'line'>('order')

const current=computed(()=>{
    if(scope.value==='line'){
        if(props.line){
            return props.line.discount
        }
        return null
    }
    return props.applied
})

const lineId=computed(()=>{
    if(scope.value==='line'&&props.line){
        return props.line.id
    }
    return null
})

const title=computed(()=>{
    if(scope.value==='line'&&props.line){
        return 'Скидка на блюдо: '+props.line.name
    }
    return 'Скидка на заказ'
})

watch(()=>props.open,(open)=>{
    if(open){
        scope.value='order'
        if(props.line){
            scope.value='line'
        }
    }
})

function valueOf(item:Discount){
    if(item.kind==='percent'){
        return ''+item.value+' %'
    }
    return ''+item.value+' с'
}
</script>

<template>
    <BaseDialog :open="open" :title="title" @close="emit('close')">
        <div class="rc-seg" role="group" aria-label="Область">
            <button type="button" class="rc-btn min-h-12 flex-1" :class="scope==='order'?'rc-btn--primary':'rc-btn--ghost'" :aria-pressed="scope==='order'" @click="scope='order'">На заказ</button>
            <button type="button" class="rc-btn min-h-12 flex-1" :class="scope==='line'?'rc-btn--primary':'rc-btn--ghost'" :aria-pressed="scope==='line'" :disabled="!line" :title="line?'':'Выберите блюдо в чеке'" @click="scope='line'">На блюдо</button>
        </div>
        <div v-if="current" class="rc-lcd flex items-center justify-between gap-4 px-4 py-2" role="status">
            <span>Сейчас: {{current.name}}</span>
            <AppButton variant="danger" :disabled="busy" @click="emit('remove',lineId)">Убрать скидку</AppButton>
        </div>
        <p v-if="refs.discounts.length===0">Скидок нет</p>
        <div class="grid grid-cols-2 gap-2">
            <TileButton class="items-center! justify-center! text-center!" v-for="item in refs.discounts" :key="item.id" :selected="current!==null&&current.discountId===item.id" :disabled="busy" @click="emit('choose',item.id,lineId)">
                <span class="text-xl">{{item.name}}</span>
                <span class="text-sm">{{valueOf(item)}}</span>
            </TileButton>
        </div>
    </BaseDialog>
</template>
