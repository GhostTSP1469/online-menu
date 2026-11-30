<script setup lang="ts">
import type {KitchenState} from '~/types'

const props=defineProps<{state:KitchenState}>()
const names:Record<KitchenState,string>={new:'Не отправлено',sent:'Отправлено',started:'Готовится',ready:'Готово',taken:'Выдано'}
const label=computed(()=>names[props.state])
</script>

<template>
    <span :class="'rc-badge--'+state" class="rc-badge">{{label}}</span>
</template>
