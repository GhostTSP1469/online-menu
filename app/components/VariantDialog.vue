<script setup lang="ts">
import type {Dish} from '~/types'

defineProps<{dish:Dish|null}>()
const emit=defineEmits<{close:[],choose:[variantId:number]}>()
</script>

<template>
    <BaseDialog :open="dish!==null" :title="dish?dish.name:''" @close="emit('close')">
        <div v-if="dish&&dish.variants" class="vd-list" role="group" :aria-label="'Варианты '+dish.name">
            <button v-for="item in dish.variants" :key="item.id" type="button" class="vd-item" @click="emit('choose',item.id)">
                <span class="vd-name">{{item.name}}</span>
                <AppMoney :value="item.price" class="vd-price"/>
            </button>
        </div>
    </BaseDialog>
</template>
