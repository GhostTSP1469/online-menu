<script setup lang="ts">
const props=defineProps<{value:number}>()
const formatter=new Intl.NumberFormat('ru-RU',{minimumFractionDigits:0,maximumFractionDigits:2})
const text=computed(()=>formatter.format(props.value)+' с')
</script>

<template>
    <span class="tabular-nums whitespace-nowrap">{{text}}</span>
</template>
