<script setup lang="ts">
import type {Hall} from '~/types'

defineProps<{halls:Hall[]}>()
const model=defineModel<number|null>({default:null})
</script>

<template>
    <div class="rs-pair" role="tablist" aria-label="Залы">
        <button v-for="hall in halls" :key="hall.id" type="button" role="tab" :aria-selected="model===hall.id" class="rs-key" :class="model===hall.id?'rs-key--on':'rs-key--fn'" @click="model=hall.id">{{hall.name}}</button>
    </div>
</template>
