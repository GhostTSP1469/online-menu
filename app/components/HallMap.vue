<script setup lang="ts">
import type {Table} from '~/types'

defineProps<{tables:Table[],picked?:number|null}>()
const emit=defineEmits<{select:[id:number]}>()
</script>

<template>
    <div class="rs-plan" role="group" aria-label="План зала">
        <TableTile v-for="table in tables" :key="table.id" :table="table" :picked="picked===table.id" @select="emit('select',$event)"/>
    </div>
</template>
