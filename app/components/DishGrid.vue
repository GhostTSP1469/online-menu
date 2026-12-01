<script setup lang="ts">
import type {Dish} from '~/types'

defineProps<{dishes:Dish[],locked:boolean}>()
const emit=defineEmits<{add:[id:number]}>()
const menu=useMenuStore()

function left(dish:Dish){
    if(dish.stop){
        return null
    }
    return menu.remainingOf(dish.id)
}

function labelOf(dish:Dish){
    if(dish.stop){
        return dish.name+', стоп'
    }
    const count=left(dish)
    if(count!==null){
        return dish.name+', осталось '+count
    }
    return dish.name
}
</script>

<template>
    <div class="flex flex-col gap-2 min-h-0">
        <p v-if="locked" role="status" class="rc-panel px-4 py-3 text-text-muted">Напечатан пречек</p>
        <p v-else-if="dishes.length===0" class="px-1 py-3 text-text-muted">В категории нет блюд</p>
        <div class="rc-menu flex-1 min-h-0">
            <TileButton v-for="dish in dishes" :key="dish.id" :stop="dish.stop" :disabled="locked" :aria-label="labelOf(dish)" @click="emit('add',dish.id)">
                <span v-if="left(dish)!==null" class="rc-left" :class="(left(dish) as number)<=3?'rc-left--low':''" aria-hidden="true">{{left(dish)}} порц.</span>
                <span class="font-semibold" :class="left(dish)!==null?'pr-16':''">{{dish.name}}</span>
                <span v-if="dish.stop" class="text-sm">Стоп</span>
                <span v-else-if="dish.variants&&dish.variants.length" class="text-base">от <AppMoney :value="Math.min(...dish.variants.map(item=>item.price))"/></span>
                <AppMoney v-else :value="dish.price" class="text-base"/>
            </TileButton>
        </div>
    </div>
</template>
