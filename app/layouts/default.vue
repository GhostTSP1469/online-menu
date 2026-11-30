<script setup lang="ts">
const route=useRoute()
const ownChrome=computed(()=>route.meta.chrome==='own')
</script>

<template>
    <div class="h-dvh flex flex-col">
        <AppHeader v-if="!ownChrome"/>
        <main class="flex-1 flex flex-col min-h-0 overflow-auto">
            <slot/>
        </main>
    </div>
</template>
