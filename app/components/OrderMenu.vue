<script setup lang="ts">
import type {Category,Dish} from '~/types'

type Cell={key:string,kind:'back'|'next'|'category'|'dish',category:Category|null,dish:Dish|null}

defineProps<{locked:boolean,frameId:number|null}>()
const categoryId=defineModel<number|null>('category',{default:null})
const emit=defineEmits<{add:[id:number]}>()
const menu=useMenuStore()
const page=ref(0)
const size=14

const items=computed(()=>{
    const list:Cell[]=[]
    for(const item of menu.categories){
        if(item.parentId===categoryId.value){
            list.push({key:'c'+item.id,kind:'category',category:item,dish:null})
        }
    }
    if(categoryId.value!==null){
        for(const dish of menu.dishesOf(categoryId.value)){
            list.push({key:'d'+dish.id,kind:'dish',category:null,dish})
        }
    }
    return list
})
const room=computed(()=>{
    let count=size
    if(categoryId.value!==null){
        count--
    }
    if(items.value.length>count){
        count--
    }
    return count
})
const pages=computed(()=>Math.max(1,Math.ceil(items.value.length/room.value)))
const cells=computed(()=>{
    const list:Cell[]=[]
    if(categoryId.value!==null){
        list.push({key:'back',kind:'back',category:null,dish:null})
    }
    const start=page.value*room.value
    for(const cell of items.value.slice(start,start+room.value)){
        list.push(cell)
    }
    if(pages.value>1){
        while(list.length<size-1){
            list.push({key:'gap'+list.length,kind:'next',category:null,dish:null})
        }
        list.push({key:'next',kind:'next',category:null,dish:null})
    }
    return list
})

watch(categoryId,()=>{
    page.value=0
})

function up(){
    const current=menu.categories.find((item)=>item.id===categoryId.value)
    if(current){
        categoryId.value=current.parentId
        return
    }
    categoryId.value=null
}

function next(){
    page.value=(page.value+1)%pages.value
}

function sizeOf(name:string){
    if(name.length>34){
        return 'rk-key--xs'
    }
    if(name.length>20){
        return 'rk-key--sm'
    }
    return ''
}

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

function lowOf(dish:Dish){
    const count=left(dish)
    if(count!==null&&count<=3){
        return 'rc-left--low'
    }
    return ''
}

function colorOf(category:Category){
    if(category.color){
        return {'--rk-c':'color-mix(in srgb,'+category.color+' 82%,#ffffff)'}
    }
    return {}
}

</script>

<template>
    <div class="rc-menu" aria-label="Меню">
        <template v-for="(cell,index) in cells" :key="cell.key">
            <button v-if="cell.kind==='back'" type="button" class="rk-key" aria-label="Назад" @click="up">←</button>
            <button v-else-if="cell.kind==='next'&&index===size-1" type="button" class="rk-key" aria-label="Следующая страница" @click="next">↓</button>
            <span v-else-if="cell.kind==='next'" aria-hidden="true"></span>
            <button v-else-if="cell.category" type="button" class="rk-key rk-key--folder rc-cat" :class="sizeOf(cell.category.name)" :style="colorOf(cell.category)" @click="categoryId=cell.category.id">{{cell.category.name}}</button>
            <button v-else-if="cell.dish" type="button" class="rk-key rc-tile" :class="[sizeOf(cell.dish.name),cell.dish.stop?'rc-tile--stop':'',frameId===cell.dish.id?'rc-tile--selected':'',locked?'rc-tile--disabled':'']" :disabled="locked||cell.dish.stop" :aria-label="labelOf(cell.dish)" @click="emit('add',cell.dish.id)">
                <span v-if="left(cell.dish)!==null" class="rc-left" :class="lowOf(cell.dish)" aria-hidden="true">{{left(cell.dish)}} порц.</span>
                <span class="rk-key__label">{{cell.dish.name}}</span>
            </button>
        </template>
    </div>
</template>
