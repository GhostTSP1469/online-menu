<script setup lang="ts">
import type {KitchenTicket} from '~/types'

defineProps<{tickets:KitchenTicket[]}>()
const emit=defineEmits<{error:[message:string]}>()
</script>

<template>
    <div class="kds-cols">
        <TicketCard v-for="ticket in tickets" :key="ticket.orderId+'-'+ticket.packageNo" :ticket="ticket" @error="emit('error',$event)"/>
    </div>
</template>
