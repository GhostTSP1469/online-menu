<script setup lang="ts">
const props=defineProps<{open:boolean,tableId:number|null,guests:number,number:number,busy:boolean}>()
const emit=defineEmits<{close:[],move:[tableId:number],guests:[guests:number]}>()
const guestCount=ref(1)
const hall=useHallStore()
const hallId=ref<number|null>(null)
const statusNames={free:'свободен',busy:'занят',mine:'мой',precheck:'пречек'}

const tables=computed(()=>{
    const found=hall.halls.find((item)=>item.id===hallId.value)
    if(!found){
        return []
    }
    return found.tables.filter((table)=>table.id!==props.tableId)
})
const tableName=computed(()=>{
    for(const item of hall.halls){
        const found=item.tables.find((table)=>table.id===props.tableId)
        if(found){
            return item.name+' · стол '+found.name
        }
    }
    return '—'
})

watch(()=>props.open,async(open)=>{
    if(!open){
        return
    }
    guestCount.value=props.guests
    await hall.load()
    for(const item of hall.halls){
        if(item.tables.some((table)=>table.id===props.tableId)){
            hallId.value=item.id
        }
    }
    const first=hall.halls[0]
    if(hallId.value===null&&first){
        hallId.value=first.id
    }
})
</script>

<template>
    <BaseDialog :open="open" title="Свойства заказа" @close="emit('close')">
        <dl class="grid grid-cols-3 gap-2">
            <div class="rc-lcd px-3 py-2"><dt>Заказ</dt><dd class="text-lg font-bold">№ {{number}}</dd></div>
            <div class="rc-lcd px-3 py-2"><dt>Стол</dt><dd class="text-lg font-bold">{{tableName}}</dd></div>
            <div class="rc-lcd px-3 py-2"><dt>Гостей</dt><dd class="text-lg font-bold">{{guests}}</dd></div>
        </dl>
        <div class="flex items-center gap-2">
            <span class="rc-eyebrow mr-auto">Число гостей</span>
            <AppButton aria-label="Меньше гостей" :disabled="guestCount<=1" @click="guestCount--">−</AppButton>
            <output class="rc-lcd min-w-12 min-h-12 flex items-center justify-center text-xl font-bold" aria-label="Гостей">{{guestCount}}</output>
            <AppButton aria-label="Больше гостей" @click="guestCount++">+</AppButton>
            <AppButton class="rc-btn--go" :disabled="busy||guestCount===guests" @click="emit('guests',guestCount)">Сохранить</AppButton>
        </div>
        <h3 class="rc-eyebrow">Сменить стол</h3>
        <HallTabs v-model="hallId" :halls="hall.halls"/>
        <div class="grid grid-cols-4 gap-2">
            <button v-for="table in tables" :key="table.id" type="button" class="rc-table min-h-20" :class="'rc-table--'+hall.tableStatus(table.id)" :disabled="busy" :aria-label="'Стол '+table.name+', '+statusNames[hall.tableStatus(table.id)]" @click="emit('move',table.id)">
                <span>{{table.name}}</span>
                <span class="text-sm">{{table.seats}} мест</span>
            </button>
        </div>
    </BaseDialog>
</template>
