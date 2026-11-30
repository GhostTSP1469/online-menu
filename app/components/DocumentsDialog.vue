<script setup lang="ts">
import type {OrderDocument} from '~/types'

defineProps<{open:boolean,documents:OrderDocument[]}>()
const emit=defineEmits<{close:[]}>()
const shownId=ref<number|null>(null)
const formatter=new Intl.DateTimeFormat('ru-RU',{hour:'2-digit',minute:'2-digit',second:'2-digit'})

function timeOf(value:string){
    return formatter.format(new Date(value))
}

function toggle(id:number){
    if(shownId.value===id){
        shownId.value=null
    }else{
        shownId.value=id
    }
}
</script>

<template>
    <BaseDialog :open="open" title="Документы заказа" @close="emit('close')">
        <p v-if="documents.length===0" class="text-text-muted">Документов пока нет</p>
        <ul class="flex flex-col gap-1 max-h-96 overflow-auto min-w-[28rem]">
            <li v-for="item in documents" :key="item.id" class="flex flex-col">
                <button type="button" class="rc-btn rc-btn--ghost min-h-12 px-3 flex justify-between items-center gap-2" :aria-expanded="shownId===item.id" @click="toggle(item.id)">
                    <span class="tabular-nums">{{timeOf(item.at)}}</span>
                    <span class="flex-1 text-left">{{item.title}}</span>
                    <span class="text-sm text-text-muted">{{item.byName}}</span>
                    <AppMoney :value="item.amount"/>
                </button>
                <ul v-if="shownId===item.id" class="rc-lcd px-3 py-2 text-sm">
                    <li v-for="line in item.lines" :key="line.id" class="flex justify-between"><span>{{line.name}}</span><span>× {{line.qty}}</span></li>
                </ul>
            </li>
        </ul>
    </BaseDialog>
</template>
