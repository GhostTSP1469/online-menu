<script setup lang="ts">
import type {DeleteReason} from '~/types'

defineProps<{open:boolean,title:string,reasons:DeleteReason[]}>()
const emit=defineEmits<{close:[],choose:[id:number]}>()
</script>

<template>
    <div v-if="open" class="rc-menu" role="group" :aria-label="title">
        <button type="button" class="rk-key rk-key--back" aria-label="Отмена" @click="emit('close')">←</button>
        <button v-for="reason in reasons" :key="reason.id" type="button" class="rk-key" :class="reason.name.length>14?'rk-key--sm':''" @click="emit('choose',reason.id)">{{reason.name}}</button>
        <p v-if="reasons.length===0" class="col-span-2 p-2 text-base">Нет подходящих причин</p>
    </div>
</template>
