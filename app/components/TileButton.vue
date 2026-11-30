<script setup lang="ts">
const props=withDefaults(defineProps<{selected?:boolean,disabled?:boolean,stop?:boolean}>(),{selected:false,disabled:false,stop:false})
const classes=computed(()=>{
    const list=['rc-tile']
    if(props.selected){
        list.push('rc-tile--selected')
    }
    if(props.disabled){
        list.push('rc-tile--disabled')
    }
    if(props.stop){
        list.push('rc-tile--stop')
    }
    return list
})
</script>

<template>
    <button type="button" :class="classes" :disabled="disabled||stop" :aria-pressed="selected" class="min-h-24 p-3 flex flex-col items-start justify-between gap-2 text-left">
        <slot/>
    </button>
</template>
