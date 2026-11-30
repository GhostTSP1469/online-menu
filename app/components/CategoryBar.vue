<script setup lang="ts">
import type {Category} from '~/types'

const props=defineProps<{categories:Category[]}>()
const model=defineModel<number|null>({default:null})

const roots=computed(()=>props.categories.filter((item)=>item.parentId===null))
const parentId=computed(()=>{
    const current=props.categories.find((item)=>item.id===model.value)
    if(!current){
        return null
    }
    if(current.parentId===null){
        return current.id
    }
    return current.parentId
})
const children=computed(()=>props.categories.filter((item)=>item.parentId!==null&&item.parentId===parentId.value))
</script>

<template>
    <nav class="flex flex-col gap-2" aria-label="Категории">
        <div class="rc-seg flex-wrap">
            <button v-for="category in roots" :key="category.id" type="button" class="rc-btn rc-cat min-h-14 px-4 whitespace-nowrap shrink-0" :style="{'--tile-color':category.color}" :class="parentId===category.id?'rc-btn--primary':'rc-btn--ghost'" :aria-pressed="parentId===category.id" @click="model=category.id">{{category.name}}</button>
        </div>
        <div v-if="children.length>0" class="rc-seg rc-seg--sub">
            <button v-for="category in children" :key="category.id" type="button" class="rc-btn rc-cat min-h-12 px-4 whitespace-nowrap shrink-0" :style="{'--tile-color':category.color}" :class="model===category.id?'rc-btn--primary':'rc-btn--ghost'" :aria-pressed="model===category.id" @click="model=category.id">{{category.name}}</button>
        </div>
    </nav>
</template>
