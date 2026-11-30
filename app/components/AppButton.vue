<script setup lang="ts">
const props=withDefaults(defineProps<{variant?:'default'|'primary'|'danger'|'ghost',disabled?:boolean,type?:'button'|'submit'}>(),{variant:'default',disabled:false,type:'button'})
const classes=computed(()=>{
    const list=['rc-btn']
    if(props.variant!=='default'){
        list.push('rc-btn--'+props.variant)
    }
    return list
})
</script>

<template>
    <button :type="type" :class="classes" :disabled="disabled" class="min-h-12 px-4">
        <slot/>
    </button>
</template>
